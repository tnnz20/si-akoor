import { db } from '@/db/index.server';
import {
  type Department,
  type EmployeeType,
  type UserRole,
  departmentEnum,
  employeeTypeEnum,
  userProfiles,
  userRoleEnum,
  users,
} from '@/db/schema/schema';
import { and, eq, isNull, or, sql } from 'drizzle-orm';
import { SignJWT, jwtVerify } from 'jose';
import crypto from 'node:crypto';

import { verifyPassword } from '@/lib/password.server';

const DEV_JWT_SECRET = 'si-akoor-dev-jwt-secret-key-min-32-chars-2026';
const MIN_JWT_SECRET_LENGTH = 32;
const ISSUER = 'urn:siakoor:issuer';
const AUDIENCE = 'urn:siakoor:audience';
const DUMMY_PASSWORD_HASH = `${'0'.repeat(32)}:${'0'.repeat(128)}`;
const POSITIVE_INT_PATTERN = /^\d+$/;

export const DEFAULT_ACCESS_TOKEN_TTL_SECONDS = 15 * 60;
export const DEFAULT_REFRESH_TOKEN_TTL_SECONDS = 24 * 60 * 60;
export const DEFAULT_REFRESH_TOKEN_REMEMBER_TTL_SECONDS = 30 * 24 * 60 * 60;
export const MAX_JWT_TTL_SECONDS = 365 * 24 * 60 * 60;

export interface AuthUserIdentity {
  id: string;
  username: string;
  email: string | null;
  role: UserRole;
  fullName: string;
  slug: string;
  nip: string | null;
  employeeType: EmployeeType;
  department: Department | null;
  position: string | null;
  avatarUrl: string | null;
}

export interface AuthUserPayload extends AuthUserIdentity {
  sid: string;
}

function parsePositiveIntEnv(envVarName: string, defaultValue: number): number {
  const raw = process.env[envVarName]?.trim();
  if (!raw) return defaultValue;

  if (!POSITIVE_INT_PATTERN.test(raw)) {
    throw new Error(`${envVarName} must be a positive integer (seconds), got "${raw}".`);
  }

  const parsed = Number(raw);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    throw new Error(`${envVarName} must be a positive safe integer (seconds), got "${raw}".`);
  }

  if (parsed > MAX_JWT_TTL_SECONDS) {
    throw new Error(
      `${envVarName} must be between 1 and ${MAX_JWT_TTL_SECONDS} seconds (1 year), got "${raw}".`
    );
  }

  return parsed;
}

export function getAccessTokenTtlSeconds(): number {
  return parsePositiveIntEnv('JWT_ACCESS_TTL_SECONDS', DEFAULT_ACCESS_TOKEN_TTL_SECONDS);
}

export function getRefreshTokenTtlSeconds(remember = false): number {
  return remember
    ? parsePositiveIntEnv(
        'JWT_REFRESH_REMEMBER_TTL_SECONDS',
        DEFAULT_REFRESH_TOKEN_REMEMBER_TTL_SECONDS
      )
    : parsePositiveIntEnv('JWT_REFRESH_TTL_SECONDS', DEFAULT_REFRESH_TOKEN_TTL_SECONDS);
}

function getJwtSecretKey(): Uint8Array {
  const secret = process.env.JWT_SECRET?.trim();
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('FATAL: JWT_SECRET environment variable is required in production.');
    }
    return new TextEncoder().encode(DEV_JWT_SECRET);
  }
  if (process.env.NODE_ENV === 'production' && secret.length < MIN_JWT_SECRET_LENGTH) {
    throw new Error(
      `FATAL: JWT_SECRET must be at least ${MIN_JWT_SECRET_LENGTH} characters in production.`
    );
  }
  return new TextEncoder().encode(secret);
}

function isUserRole(value: unknown): value is UserRole {
  return typeof value === 'string' && userRoleEnum.enumValues.some((role) => role === value);
}

function isEmployeeType(value: unknown): value is EmployeeType {
  return (
    typeof value === 'string' &&
    employeeTypeEnum.enumValues.some((employeeType) => employeeType === value)
  );
}

function isDepartment(value: unknown): value is Department {
  return (
    typeof value === 'string' &&
    departmentEnum.enumValues.some((department) => department === value)
  );
}

/**
 * Signs a short-lived access token containing authenticated user and session claims.
 */
export async function signAccessToken(payload: AuthUserPayload): Promise<string> {
  return new SignJWT({
    tokenType: 'access',
    sid: payload.sid,
    username: payload.username,
    email: payload.email,
    role: payload.role,
    fullName: payload.fullName,
    slug: payload.slug,
    nip: payload.nip,
    employeeType: payload.employeeType,
    department: payload.department,
    position: payload.position,
    avatarUrl: payload.avatarUrl,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(payload.id)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${getAccessTokenTtlSeconds()}s`)
    .sign(getJwtSecretKey());
}

/**
 * Signs a unique refresh token bound to a persistent sessions row via sid and jti.
 */
export async function signRefreshToken(
  userId: string,
  sessionId: string,
  remember = false
): Promise<string> {
  return new SignJWT({ tokenType: 'refresh', sid: sessionId })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setJti(crypto.randomUUID())
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${getRefreshTokenTtlSeconds(remember)}s`)
    .sign(getJwtSecretKey());
}

/**
 * Verifies an access token and validates token type, session ID, and enum claims.
 */
export async function verifyAccessToken(token: string): Promise<AuthUserPayload | null> {
  const secretKey = getJwtSecretKey();

  try {
    const { payload } = await jwtVerify(token, secretKey, {
      algorithms: ['HS256'],
      issuer: ISSUER,
      audience: AUDIENCE,
    });

    if (payload.tokenType !== 'access') return null;
    if (typeof payload.sub !== 'string' || !payload.sub) return null;
    if (typeof payload.sid !== 'string' || !payload.sid) return null;
    if (typeof payload.username !== 'string' || !payload.username) return null;
    if (typeof payload.fullName !== 'string' || !payload.fullName) return null;
    if (typeof payload.slug !== 'string' || !payload.slug) return null;
    if (!isUserRole(payload.role)) return null;
    if (!isEmployeeType(payload.employeeType)) return null;

    const department =
      payload.department === null || payload.department === undefined
        ? null
        : isDepartment(payload.department)
          ? payload.department
          : undefined;
    if (department === undefined) return null;

    return {
      id: payload.sub,
      sid: payload.sid,
      username: payload.username,
      email: typeof payload.email === 'string' ? payload.email : null,
      role: payload.role,
      fullName: payload.fullName,
      slug: payload.slug,
      nip: typeof payload.nip === 'string' ? payload.nip : null,
      employeeType: payload.employeeType,
      department,
      position: typeof payload.position === 'string' ? payload.position : null,
      avatarUrl: typeof payload.avatarUrl === 'string' ? payload.avatarUrl : null,
    };
  } catch {
    return null;
  }
}

/**
 * Verifies a refresh token and validates token type and session ID.
 */
export async function verifyRefreshToken(
  token: string
): Promise<{ userId: string; sessionId: string } | null> {
  const secretKey = getJwtSecretKey();

  try {
    const { payload } = await jwtVerify(token, secretKey, {
      algorithms: ['HS256'],
      issuer: ISSUER,
      audience: AUDIENCE,
    });

    if (payload.tokenType !== 'refresh') return null;
    if (typeof payload.sub !== 'string' || !payload.sub) return null;
    if (typeof payload.sid !== 'string' || !payload.sid) return null;

    return {
      userId: payload.sub,
      sessionId: payload.sid,
    };
  } catch {
    return null;
  }
}

export type AuthenticateUserResult =
  { success: true; user: AuthUserIdentity } | { success: false; error: string; status: 401 | 403 };

/**
 * Authenticates an active user by NIP or username against PostgreSQL.
 */
export async function authenticateUser(
  identifier: string,
  password: string
): Promise<AuthenticateUserResult> {
  const trimmedIdentifier = identifier.trim();
  const normalizedUsername = trimmedIdentifier.toLowerCase();

  if (!trimmedIdentifier) {
    return {
      success: false,
      error: 'NIP/username atau kata sandi tidak sesuai.',
      status: 401,
    };
  }

  const [user] = await db
    .select({
      id: users.id,
      username: users.username,
      email: users.email,
      passwordHash: users.passwordHash,
      role: users.role,
      isActive: users.isActive,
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
        or(
          sql`lower(${users.username}) = ${normalizedUsername}`,
          eq(userProfiles.nip, trimmedIdentifier)
        ),
        isNull(users.deletedAt),
        isNull(userProfiles.deletedAt)
      )
    )
    .limit(1);

  if (!user) {
    // Match scrypt cost for unknown identifiers to reduce user-existence timing leaks.
    await verifyPassword(password, DUMMY_PASSWORD_HASH);
    return {
      success: false,
      error: 'NIP/username atau kata sandi tidak sesuai.',
      status: 401,
    };
  }

  const isPasswordValid = await verifyPassword(password, user.passwordHash);
  if (!isPasswordValid) {
    return {
      success: false,
      error: 'NIP/username atau kata sandi tidak sesuai.',
      status: 401,
    };
  }

  if (!user.isActive) {
    return {
      success: false,
      error: 'Akun Anda telah dinonaktifkan. Hubungi administrator.',
      status: 403,
    };
  }

  await db.update(users).set({ lastLoginAt: Date.now() }).where(eq(users.id, user.id));

  return {
    success: true,
    user: {
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      fullName: user.fullName,
      slug: user.slug,
      nip: user.nip,
      employeeType: user.employeeType,
      department: user.department,
      position: user.position,
      avatarUrl: user.avatarUrl,
    },
  };
}
