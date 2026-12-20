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

import { verifyPassword } from '@/lib/password.server';

const DEV_JWT_SECRET = 'si-akoor-dev-jwt-secret-key-min-32-chars-2026';
const MIN_JWT_SECRET_LENGTH = 32;
const ISSUER = 'urn:siakoor:issuer';
const AUDIENCE = 'urn:siakoor:audience';
const DUMMY_PASSWORD_HASH = `${'0'.repeat(32)}:${'0'.repeat(128)}`;

export const ACCESS_TOKEN_TTL = '15m';
export const REFRESH_TOKEN_SESSION_TTL = '24h';
export const REFRESH_TOKEN_REMEMBER_TTL = '30d';

export interface AuthUserPayload {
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
 * Signs a short-lived access token (15m) containing authenticated user claims.
 */
export async function signAccessToken(payload: AuthUserPayload): Promise<string> {
  return new SignJWT({
    tokenType: 'access',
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
    .setExpirationTime(ACCESS_TOKEN_TTL)
    .sign(getJwtSecretKey());
}

/**
 * Signs a refresh token (24h session or 30d remember-me) containing subject user ID.
 */
export async function signRefreshToken(userId: string, remember = false): Promise<string> {
  return new SignJWT({ tokenType: 'refresh', remember })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(remember ? REFRESH_TOKEN_REMEMBER_TTL : REFRESH_TOKEN_SESSION_TTL)
    .sign(getJwtSecretKey());
}

/**
 * Verifies an access token and validates token type plus enum claims.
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
 * Verifies a refresh token and validates token type.
 */
export async function verifyRefreshToken(
  token: string
): Promise<{ userId: string; remember: boolean } | null> {
  const secretKey = getJwtSecretKey();

  try {
    const { payload } = await jwtVerify(token, secretKey, {
      algorithms: ['HS256'],
      issuer: ISSUER,
      audience: AUDIENCE,
    });

    if (payload.tokenType !== 'refresh') return null;
    if (typeof payload.sub !== 'string' || !payload.sub) return null;

    return {
      userId: payload.sub,
      remember: payload.remember === true,
    };
  } catch {
    return null;
  }
}

export type AuthenticateUserResult =
  { success: true; user: AuthUserPayload } | { success: false; error: string; status: 401 | 403 };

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
