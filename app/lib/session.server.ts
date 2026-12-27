import { db } from '@/db/index.server';
import { sessions, userProfiles, users } from '@/db/schema/schema';
import { and, eq, gt, isNull } from 'drizzle-orm';
import crypto from 'node:crypto';

import {
  getAccessTokenTtlSeconds,
  getRefreshTokenTtlSeconds,
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
} from '@/lib/auth.server';

import type { AuthUserIdentity, AuthUserPayload } from '@/types/auth';

export const ACCESS_COOKIE_NAME = 'siakoor_access_token';
export const REFRESH_COOKIE_NAME = 'siakoor_refresh_token';

const BLOCKED_REDIRECT_PATHS = new Set(['/auth/login', '/auth/logout']);
const SHA256_HEX_PATTERN = /^[0-9a-f]{64}$/;
const MAX_USER_AGENT_LENGTH = 512;
const MAX_IP_LENGTH = 64;

interface CookieOptions {
  maxAge?: number;
  httpOnly?: boolean;
  sameSite?: 'lax' | 'strict' | 'none';
  secure?: boolean;
  path?: string;
}

function safeDecodeURIComponent(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function hashRefreshToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function hashesEqual(a: string, b: string): boolean {
  if (!SHA256_HEX_PATTERN.test(a) || !SHA256_HEX_PATTERN.test(b)) return false;
  return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
}

/**
 * Coalesces concurrent async calls sharing the same key onto one in-flight promise.
 * Deletes the entry once settled so subsequent calls always execute fresh.
 */
export function createSingleFlight<T>(): (key: string, fn: () => Promise<T>) => Promise<T> {
  const inFlight = new Map<string, Promise<T>>();

  return (key: string, fn: () => Promise<T>): Promise<T> => {
    const existing = inFlight.get(key);
    if (existing) {
      return existing;
    }

    const promise = Promise.resolve()
      .then(fn)
      .finally(() => {
        if (inFlight.get(key) === promise) {
          inFlight.delete(key);
        }
      });

    inFlight.set(key, promise);
    return promise;
  };
}

/**
 * Extracts best-effort client metadata for session audit records.
 * Reads X-Forwarded-For (first hop) then X-Real-IP; intentionally ignores
 * CF-Connecting-IP because non-Cloudflare proxies typically do not strip it.
 * Do not use ipAddress for authentication or rate limiting without trusted edge sanitization.
 */
export function extractClientMetadata(request: Request): {
  userAgent: string | null;
  ipAddress: string | null;
} {
  const userAgent =
    request.headers.get('User-Agent')?.trim().slice(0, MAX_USER_AGENT_LENGTH) || null;
  const forwardedFor = request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim();
  const realIp = request.headers.get('X-Real-IP')?.trim();
  const rawIp = forwardedFor || realIp || '';
  const ipAddress = rawIp ? rawIp.slice(0, MAX_IP_LENGTH) : null;

  return { userAgent, ipAddress };
}

/**
 * Serializes a cookie name, value, and options into a Set-Cookie header string.
 */
export function serializeCookie(name: string, value: string, options: CookieOptions = {}): string {
  const {
    maxAge,
    httpOnly = true,
    sameSite = 'lax',
    secure = process.env.NODE_ENV === 'production',
    path = '/',
  } = options;

  const parts = [`${encodeURIComponent(name)}=${encodeURIComponent(value)}`];

  if (maxAge !== undefined) {
    parts.push(`Max-Age=${maxAge}`);
    const expires = new Date(Date.now() + maxAge * 1000);
    parts.push(`Expires=${expires.toUTCString()}`);
  }

  if (path) parts.push(`Path=${path}`);
  if (httpOnly) parts.push('HttpOnly');
  if (secure) parts.push('Secure');
  if (sameSite) parts.push(`SameSite=${sameSite.charAt(0).toUpperCase() + sameSite.slice(1)}`);

  return parts.join('; ');
}

function normalizePathname(pathname: string): string {
  const lower = pathname.toLowerCase();
  if (lower === '/_root.data') return '/';
  if (lower.endsWith('.data')) {
    return pathname.slice(0, -'.data'.length) || '/';
  }
  return pathname;
}

/**
 * Parses cookies from an incoming HTTP Request safely without throwing on malformed encoding.
 */
export function parseCookies(request: Request): Record<string, string> {
  const cookieHeader = request.headers.get('Cookie') || '';
  const cookies: Record<string, string> = Object.create(null);

  if (!cookieHeader) return cookies;

  for (const pair of cookieHeader.split(';')) {
    const [rawKey, ...valParts] = pair.trim().split('=');
    if (!rawKey) continue;
    const key = safeDecodeURIComponent(rawKey.trim());
    const val = safeDecodeURIComponent(valParts.join('=').trim());
    cookies[key] = val;
  }

  return cookies;
}

/**
 * Ensures redirect targets stay within the same origin, strip Single Fetch internals,
 * and never loop back to auth endpoints.
 */
export function sanitizeRedirectTo(
  rawRedirectTo: string | null | undefined,
  fallback = '/dashboard'
): string {
  if (!rawRedirectTo) return fallback;
  const trimmed = rawRedirectTo.trim();

  if (
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.startsWith('/\\') ||
    /[\r\n]/.test(trimmed)
  ) {
    return fallback;
  }

  try {
    const parsed = new URL(trimmed, 'http://localhost');
    if (parsed.origin !== 'http://localhost') return fallback;

    const pathname = normalizePathname(parsed.pathname);
    parsed.searchParams.delete('_routes');

    const canonicalPath = (pathname.replace(/\/+$/, '') || '/').toLowerCase();
    if (BLOCKED_REDIRECT_PATHS.has(canonicalPath)) return fallback;

    const search = parsed.searchParams.toString();
    return `${pathname}${search ? `?${search}` : ''}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

/**
 * Builds a clean post-login redirect target from an incoming request URL,
 * stripping React Router Single Fetch `.data` suffixes and `_routes` query params.
 */
export function buildLoginRedirectTarget(requestUrl: string, fallback = '/dashboard'): string {
  try {
    const url = new URL(requestUrl);
    return sanitizeRedirectTo(`${url.pathname}${url.search}`, fallback);
  } catch {
    return fallback;
  }
}

/**
 * Creates Set-Cookie headers for access and refresh tokens using env-configured TTLs.
 */
export function createAuthCookies(
  tokens: { accessToken: string; refreshToken: string },
  options: { remember?: boolean } = {}
): Headers {
  const headers = new Headers();
  headers.append(
    'Set-Cookie',
    serializeCookie(ACCESS_COOKIE_NAME, tokens.accessToken, {
      maxAge: getAccessTokenTtlSeconds(),
    })
  );
  headers.append(
    'Set-Cookie',
    serializeCookie(REFRESH_COOKIE_NAME, tokens.refreshToken, {
      maxAge: options.remember ? getRefreshTokenTtlSeconds(true) : undefined,
    })
  );
  return headers;
}

/**
 * Re-issues only the access token cookie carrying updated user profile claims
 * while preserving the existing DB-backed refresh session cookie.
 */
export async function createAccessTokenCookie(user: AuthUserPayload): Promise<Headers> {
  const accessToken = await signAccessToken(user);
  const headers = new Headers();
  headers.append(
    'Set-Cookie',
    serializeCookie(ACCESS_COOKIE_NAME, accessToken, {
      maxAge: getAccessTokenTtlSeconds(),
    })
  );
  return headers;
}

/**
 * Creates Set-Cookie headers that immediately invalidate auth cookies.
 */
export function clearAuthCookies(): Headers {
  const headers = new Headers();
  headers.append('Set-Cookie', serializeCookie(ACCESS_COOKIE_NAME, '', { maxAge: 0 }));
  headers.append('Set-Cookie', serializeCookie(REFRESH_COOKIE_NAME, '', { maxAge: 0 }));
  return headers;
}

/**
 * Persists a new DB-backed session with a SHA-256 hashed refresh token and returns Set-Cookie headers.
 */
export async function createUserSession(
  request: Request,
  user: AuthUserIdentity,
  options: { remember?: boolean } = {}
): Promise<{ sessionId: string; headers: Headers }> {
  const remember = options.remember === true;
  const sessionId = crypto.randomUUID();
  const now = Date.now();
  const expiresAt = now + getRefreshTokenTtlSeconds(remember) * 1000;
  const { userAgent, ipAddress } = extractClientMetadata(request);

  const accessToken = await signAccessToken({ ...user, sid: sessionId });
  const refreshToken = await signRefreshToken(user.id, sessionId, remember);

  await db.insert(sessions).values({
    id: sessionId,
    userId: user.id,
    refreshTokenHash: hashRefreshToken(refreshToken),
    remember,
    userAgent,
    ipAddress,
    expiresAt,
    lastUsedAt: now,
    createdAt: now,
    updatedAt: now,
  });

  const headers = createAuthCookies({ accessToken, refreshToken }, { remember });
  return { sessionId, headers };
}

async function revokeSessionById(sessionId: string, now = Date.now()): Promise<void> {
  await db
    .update(sessions)
    .set({ revokedAt: now, updatedAt: now })
    .where(and(eq(sessions.id, sessionId), isNull(sessions.revokedAt)));
}

/**
 * Revokes every active session belonging to a user (e.g. password reset, deactivation, soft delete).
 */
export async function revokeAllUserSessions(
  userId: string,
  now = Date.now(),
  executor: Pick<typeof db, 'update'> = db
): Promise<void> {
  await executor
    .update(sessions)
    .set({ revokedAt: now, updatedAt: now })
    .where(and(eq(sessions.userId, userId), isNull(sessions.revokedAt)));
}

/**
 * Revokes the current request's DB session row if a valid refresh or access token cookie is present.
 */
export async function revokeSessionFromRequest(request: Request): Promise<void> {
  const cookies = parseCookies(request);
  const refreshToken = cookies[REFRESH_COOKIE_NAME];
  const accessToken = cookies[ACCESS_COOKIE_NAME];

  let sessionId: string | null = null;
  if (refreshToken) {
    sessionId = (await verifyRefreshToken(refreshToken))?.sessionId ?? null;
  }
  if (!sessionId && accessToken) {
    sessionId = (await verifyAccessToken(accessToken))?.sid ?? null;
  }

  if (sessionId) {
    await revokeSessionById(sessionId);
  }
}

interface SessionRotationResult {
  user: AuthUserPayload;
  accessToken: string;
  refreshToken: string;
  remember: boolean;
}

const coalesceRefresh = createSingleFlight<SessionRotationResult | null>();

async function rotateSession(
  refreshPayload: { userId: string; sessionId: string },
  incomingHash: string
): Promise<SessionRotationResult | null> {
  const now = Date.now();
  const [row] = await db
    .select({
      refreshTokenHash: sessions.refreshTokenHash,
      remember: sessions.remember,
      expiresAt: sessions.expiresAt,
      revokedAt: sessions.revokedAt,
      id: users.id,
      username: users.username,
      email: users.email,
      role: users.role,
      isActive: users.isActive,
      userDeletedAt: users.deletedAt,
      fullName: userProfiles.fullName,
      slug: userProfiles.slug,
      nip: userProfiles.nip,
      employeeType: userProfiles.employeeType,
      department: userProfiles.department,
      position: userProfiles.position,
      avatarUrl: userProfiles.avatarUrl,
      profileDeletedAt: userProfiles.deletedAt,
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .innerJoin(userProfiles, eq(userProfiles.userId, users.id))
    .where(
      and(eq(sessions.id, refreshPayload.sessionId), eq(sessions.userId, refreshPayload.userId))
    )
    .limit(1);

  if (
    !row ||
    row.revokedAt !== null ||
    row.expiresAt <= now ||
    !row.isActive ||
    row.userDeletedAt !== null ||
    row.profileDeletedAt !== null
  ) {
    return null;
  }

  if (!hashesEqual(incomingHash, row.refreshTokenHash)) {
    // Replay of an already-rotated refresh token: revoke the entire session immediately.
    await revokeSessionById(refreshPayload.sessionId, now);
    return null;
  }

  const userPayload: AuthUserPayload = {
    id: row.id,
    sid: refreshPayload.sessionId,
    username: row.username,
    email: row.email,
    role: row.role,
    fullName: row.fullName,
    slug: row.slug,
    nip: row.nip,
    employeeType: row.employeeType,
    department: row.department,
    position: row.position,
    avatarUrl: row.avatarUrl,
  };

  const newAccessToken = await signAccessToken(userPayload);
  const newRefreshToken = await signRefreshToken(
    userPayload.id,
    refreshPayload.sessionId,
    row.remember
  );
  const newHash = hashRefreshToken(newRefreshToken);
  const newExpiresAt = now + getRefreshTokenTtlSeconds(row.remember) * 1000;

  const [rotated] = await db
    .update(sessions)
    .set({
      refreshTokenHash: newHash,
      expiresAt: newExpiresAt,
      lastUsedAt: now,
      updatedAt: now,
    })
    .where(
      and(
        eq(sessions.id, refreshPayload.sessionId),
        eq(sessions.refreshTokenHash, incomingHash),
        isNull(sessions.revokedAt),
        gt(sessions.expiresAt, now)
      )
    )
    .returning({ id: sessions.id });

  if (!rotated) {
    // Concurrent rotation/replay won the race; revoke session to fail closed.
    await revokeSessionById(refreshPayload.sessionId, now);
    return null;
  }

  return {
    user: userPayload,
    accessToken: newAccessToken,
    refreshToken: newRefreshToken,
    remember: row.remember,
  };
}

export interface GetAuthUserResult {
  user: AuthUserPayload;
  headers?: Headers;
}

/**
 * Resolves the authenticated user from incoming cookies.
 * Uses stateless access token fast path, and DB-backed single-use rotation with replay detection on refresh.
 * Simultaneous requests carrying the same verified refresh token coalesce onto one in-flight rotation.
 */
export async function getAuthUser(request: Request): Promise<GetAuthUserResult | null> {
  const cookies = parseCookies(request);
  const accessToken = cookies[ACCESS_COOKIE_NAME];
  const refreshToken = cookies[REFRESH_COOKIE_NAME];

  if (accessToken) {
    const verified = await verifyAccessToken(accessToken);
    if (verified) {
      return { user: verified };
    }
  }

  if (!refreshToken) {
    return null;
  }

  const refreshPayload = await verifyRefreshToken(refreshToken);
  if (!refreshPayload) {
    return null;
  }

  const incomingHash = hashRefreshToken(refreshToken);
  const rotated = await coalesceRefresh(`${refreshPayload.sessionId}:${incomingHash}`, () =>
    rotateSession(refreshPayload, incomingHash)
  );
  if (!rotated) {
    return null;
  }

  const headers = createAuthCookies(
    { accessToken: rotated.accessToken, refreshToken: rotated.refreshToken },
    { remember: rotated.remember }
  );

  return { user: rotated.user, headers };
}
