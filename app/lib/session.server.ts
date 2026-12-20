import { db } from '@/db/index.server';
import { userProfiles, users } from '@/db/schema/schema';
import { and, eq, isNull } from 'drizzle-orm';

import {
  type AuthUserPayload,
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
} from '@/lib/auth.server';

export const ACCESS_COOKIE_NAME = 'siakoor_access_token';
export const REFRESH_COOKIE_NAME = 'siakoor_refresh_token';

// 15 minutes for access token; 30 days for persistent "remember me" refresh token
export const ACCESS_TOKEN_MAX_AGE = 15 * 60;
export const REFRESH_TOKEN_REMEMBER_MAX_AGE = 30 * 24 * 60 * 60;

const BLOCKED_REDIRECT_PATHS = new Set(['/auth/login', '/auth/logout']);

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
 * Creates Set-Cookie headers for access and refresh tokens.
 */
export function createAuthCookies(
  tokens: { accessToken: string; refreshToken: string },
  options: { remember?: boolean } = {}
): Headers {
  const headers = new Headers();
  headers.append(
    'Set-Cookie',
    serializeCookie(ACCESS_COOKIE_NAME, tokens.accessToken, {
      maxAge: ACCESS_TOKEN_MAX_AGE,
    })
  );
  headers.append(
    'Set-Cookie',
    serializeCookie(REFRESH_COOKIE_NAME, tokens.refreshToken, {
      maxAge: options.remember ? REFRESH_TOKEN_REMEMBER_MAX_AGE : undefined,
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

export interface GetAuthUserResult {
  user: AuthUserPayload;
  headers?: Headers;
}

/**
 * Resolves the authenticated user from incoming cookies, silently refreshing via DB if expired.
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

  const [dbUser] = await db
    .select({
      id: users.id,
      username: users.username,
      email: users.email,
      role: users.role,
      fullName: userProfiles.fullName,
      slug: userProfiles.slug,
      nip: userProfiles.nip,
      employeeType: userProfiles.employeeType,
      department: userProfiles.department,
      position: userProfiles.position,
      avatarUrl: userProfiles.avatarUrl,
    })
    .from(users)
    .innerJoin(userProfiles, eq(userProfiles.userId, users.id))
    .where(
      and(
        eq(users.id, refreshPayload.userId),
        eq(users.isActive, true),
        isNull(users.deletedAt),
        isNull(userProfiles.deletedAt)
      )
    )
    .limit(1);

  if (!dbUser) {
    return null;
  }

  const userPayload: AuthUserPayload = {
    id: dbUser.id,
    username: dbUser.username,
    email: dbUser.email,
    role: dbUser.role,
    fullName: dbUser.fullName,
    slug: dbUser.slug,
    nip: dbUser.nip,
    employeeType: dbUser.employeeType,
    department: dbUser.department,
    position: dbUser.position,
    avatarUrl: dbUser.avatarUrl,
  };

  const newAccessToken = await signAccessToken(userPayload);
  const newRefreshToken = await signRefreshToken(userPayload.id, refreshPayload.remember);
  const headers = createAuthCookies(
    { accessToken: newAccessToken, refreshToken: newRefreshToken },
    { remember: refreshPayload.remember }
  );

  return { user: userPayload, headers };
}
