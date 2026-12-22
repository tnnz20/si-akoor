import { db } from '@/db/index.server';
import {
  type Department,
  type EmployeeType,
  type Gender,
  type UserRole,
  sessions,
  userProfiles,
  users,
} from '@/db/schema/schema';
import {
  type CreateUserInput,
  type EditUserInput,
  type UserActionData,
  type UserActionIntent,
  type UserFieldErrors,
  type UserListQuery,
  createUserSchema,
  editUserSchema,
  extractUserFieldErrors,
  toggleUserStatusSchema,
  userIdActionSchema,
} from '@/schema/user-management';
import { and, asc, count, desc, eq, gt, isNull, or, sql } from 'drizzle-orm';
import crypto from 'node:crypto';

import { hashPassword } from '@/lib/password.server';
import { revokeAllUserSessions } from '@/lib/session.server';
import { stripIndonesianNameAffixes } from '@/lib/utils';

const DEV_DEFAULT_USER_PASSWORD = 'Tapin2026!';
const MAX_SLUG_RETRY_ATTEMPTS = 3;

export interface UserListRow {
  id: string;
  username: string;
  email: string | null;
  role: UserRole;
  isActive: boolean;
  lastLoginAt: number | null;
  createdAt: number;
  fullName: string;
  slug: string;
  gender: Gender;
  nip: string | null;
  employeeType: EmployeeType;
  department: Department | null;
  position: string | null;
  phone: string | null;
  avatarUrl: string | null;
}

export interface UserSummaryCounts {
  total: number;
  active: number;
  pns: number;
  pppk: number;
  nonAsn: number;
}

export interface UserListResult {
  items: UserListRow[];
  totalFiltered: number;
  totalPages: number;
  page: number;
  limit: number;
  summary: UserSummaryCounts;
}

export interface UserActiveSession {
  id: string;
  remember: boolean;
  userAgent: string | null;
  ipAddress: string | null;
  lastUsedAt: number;
  expiresAt: number;
  createdAt: number;
}

export interface UserDetail extends UserListRow {
  updatedAt: number;
  activeSessionCount: number;
  activeSessions: UserActiveSession[];
}

export type UserMutationResult =
  | { ok: true; message: string; slug?: string }
  | { ok: false; status: 400 | 404 | 500; error: string; fieldErrors?: UserFieldErrors };

/**
 * Reads DEFAULT_USER_PASSWORD from the environment.
 * Fails fast in production when unset; uses the local seed dev fallback otherwise.
 */
export function resolveDefaultUserPassword(): string {
  const configured = process.env.DEFAULT_USER_PASSWORD;
  if (configured && configured.trim().length > 0) {
    return configured;
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error('DEFAULT_USER_PASSWORD wajib dikonfigurasi pada environment production.');
  }

  return DEV_DEFAULT_USER_PASSWORD;
}

/**
 * Escapes PostgreSQL LIKE/ILIKE wildcard characters so user searches match literally.
 */
export function escapeLikePattern(term: string): string {
  return term.replaceAll('\\', '\\\\').replaceAll('%', '\\%').replaceAll('_', '\\_');
}

/**
 * Normalizes an Indonesian full name (stripping honorifics and academic degrees) into a URL slug.
 */
export function slugifyFullName(fullName: string): string {
  const cleaned = stripIndonesianNameAffixes(fullName);

  const slug = cleaned
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  return slug || 'pengguna';
}

function getUniqueConstraintName(error: unknown): string | null {
  const candidates: unknown[] = [error];
  if (typeof error === 'object' && error !== null && 'cause' in error) {
    candidates.push(error.cause);
  }

  for (const candidate of candidates) {
    if (typeof candidate !== 'object' || candidate === null) continue;
    const code = 'code' in candidate ? candidate.code : undefined;
    if (code !== '23505') continue;

    if ('constraint_name' in candidate && typeof candidate.constraint_name === 'string') {
      return candidate.constraint_name;
    }
    if ('constraint' in candidate && typeof candidate.constraint === 'string') {
      return candidate.constraint;
    }
    return '';
  }

  return null;
}

export function isSlugUniqueConflict(error: unknown): boolean {
  return getUniqueConstraintName(error) === 'user_profiles_slug_active_idx';
}

function getUniqueConstraintFieldError(error: unknown): { field: string; message: string } | null {
  const constraint = getUniqueConstraintName(error);
  if (constraint === 'users_username_active_idx') {
    return { field: 'username', message: 'Username sudah digunakan oleh pengguna lain.' };
  }
  if (constraint === 'users_email_active_idx') {
    return { field: 'email', message: 'Email dinas sudah digunakan oleh pengguna lain.' };
  }
  if (constraint === 'user_profiles_nip_active_idx') {
    return { field: 'nip', message: 'NIP sudah terdaftar pada pegawai lain.' };
  }
  return null;
}

type DbTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function generateUniqueSlug(tx: DbTransaction, fullName: string): Promise<string> {
  const baseSlug = slugifyFullName(fullName);

  for (let suffix = 1; suffix <= 1000; suffix += 1) {
    const candidate = suffix === 1 ? baseSlug : `${baseSlug}-${suffix}`;
    const [existing] = await tx
      .select({ id: userProfiles.id })
      .from(userProfiles)
      .where(and(sql`lower(${userProfiles.slug}) = ${candidate}`, isNull(userProfiles.deletedAt)))
      .limit(1);

    if (!existing) {
      return candidate;
    }
  }

  return `${baseSlug}-${Date.now()}`;
}

async function countActiveAdminsLocked(tx: DbTransaction): Promise<number> {
  const activeAdmins = await tx
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.role, 'admin'), eq(users.isActive, true), isNull(users.deletedAt)))
    .for('update');

  return activeAdmins.length;
}

/**
 * Lists non-deleted employee users (excluding admin accounts) with server-side pagination
 * and search over fullName and NIP only.
 */
export async function listUsers(query: UserListQuery): Promise<UserListResult> {
  const baseActive = and(
    eq(users.role, 'employee'),
    isNull(users.deletedAt),
    isNull(userProfiles.deletedAt)
  );
  const filterConditions = [baseActive];

  if (query.q.length > 0) {
    const pattern = `%${escapeLikePattern(query.q)}%`;
    filterConditions.push(
      or(
        sql`${userProfiles.fullName} ILIKE ${pattern} ESCAPE '\\'`,
        sql`${userProfiles.nip} ILIKE ${pattern} ESCAPE '\\'`
      )
    );
  }

  if (query.department) {
    filterConditions.push(eq(userProfiles.department, query.department));
  }

  if (query.employeeType) {
    filterConditions.push(eq(userProfiles.employeeType, query.employeeType));
  }

  const whereFiltered = and(...filterConditions);

  const [[summaryRow], [filteredCountRow]] = await Promise.all([
    db
      .select({
        total: count(),
        active: sql<number>`count(*) filter (where ${users.isActive} = true)::int`,
        pns: sql<number>`count(*) filter (where ${userProfiles.employeeType} = 'pns')::int`,
        pppk: sql<number>`count(*) filter (where ${userProfiles.employeeType} = 'pppk')::int`,
        nonAsn: sql<number>`count(*) filter (where ${userProfiles.employeeType} = 'non_asn')::int`,
      })
      .from(users)
      .innerJoin(userProfiles, eq(userProfiles.userId, users.id))
      .where(baseActive),
    db
      .select({ total: count() })
      .from(users)
      .innerJoin(userProfiles, eq(userProfiles.userId, users.id))
      .where(whereFiltered),
  ]);

  const totalFiltered = filteredCountRow?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / query.limit));
  const page = Math.min(Math.max(1, query.page), totalPages);
  const offset = (page - 1) * query.limit;

  const items = await db
    .select({
      id: users.id,
      username: users.username,
      email: users.email,
      role: users.role,
      isActive: users.isActive,
      lastLoginAt: users.lastLoginAt,
      createdAt: users.createdAt,
      fullName: userProfiles.fullName,
      slug: userProfiles.slug,
      gender: userProfiles.gender,
      nip: userProfiles.nip,
      employeeType: userProfiles.employeeType,
      department: userProfiles.department,
      position: userProfiles.position,
      phone: userProfiles.phone,
      avatarUrl: userProfiles.avatarUrl,
    })
    .from(users)
    .innerJoin(userProfiles, eq(userProfiles.userId, users.id))
    .where(whereFiltered)
    .orderBy(desc(users.createdAt), asc(userProfiles.fullName))
    .limit(query.limit)
    .offset(offset);

  return {
    items,
    totalFiltered,
    totalPages,
    page,
    limit: query.limit,
    summary: {
      total: summaryRow?.total ?? 0,
      active: summaryRow?.active ?? 0,
      pns: summaryRow?.pns ?? 0,
      pppk: summaryRow?.pppk ?? 0,
      nonAsn: summaryRow?.nonAsn ?? 0,
    },
  };
}

/**
 * Resolves the active user ID matching a profile slug for route-level action verification.
 */
export async function getUserIdBySlug(slug: string): Promise<string | null> {
  const normalizedSlug = slug.trim().toLowerCase();
  if (!normalizedSlug) return null;

  const [row] = await db
    .select({ id: users.id })
    .from(users)
    .innerJoin(userProfiles, eq(userProfiles.userId, users.id))
    .where(
      and(
        sql`lower(${userProfiles.slug}) = ${normalizedSlug}`,
        isNull(users.deletedAt),
        isNull(userProfiles.deletedAt)
      )
    )
    .limit(1);

  return row?.id ?? null;
}

/**
 * Fetches full profile metadata and active sessions for a non-deleted user by slug.
 */
export async function getUserDetailBySlug(slug: string): Promise<UserDetail | null> {
  const normalizedSlug = slug.trim().toLowerCase();
  if (!normalizedSlug) return null;

  const [row] = await db
    .select({
      id: users.id,
      username: users.username,
      email: users.email,
      role: users.role,
      isActive: users.isActive,
      lastLoginAt: users.lastLoginAt,
      createdAt: users.createdAt,
      updatedAt: users.updatedAt,
      fullName: userProfiles.fullName,
      slug: userProfiles.slug,
      gender: userProfiles.gender,
      nip: userProfiles.nip,
      employeeType: userProfiles.employeeType,
      department: userProfiles.department,
      position: userProfiles.position,
      phone: userProfiles.phone,
      avatarUrl: userProfiles.avatarUrl,
    })
    .from(users)
    .innerJoin(userProfiles, eq(userProfiles.userId, users.id))
    .where(
      and(
        sql`lower(${userProfiles.slug}) = ${normalizedSlug}`,
        isNull(users.deletedAt),
        isNull(userProfiles.deletedAt)
      )
    )
    .limit(1);

  if (!row) return null;

  const now = Date.now();
  const activeWhere = and(
    eq(sessions.userId, row.id),
    isNull(sessions.revokedAt),
    gt(sessions.expiresAt, now)
  );

  const [[sessionCountRow], activeSessions] = await Promise.all([
    db.select({ total: count() }).from(sessions).where(activeWhere),
    db
      .select({
        id: sessions.id,
        remember: sessions.remember,
        userAgent: sessions.userAgent,
        ipAddress: sessions.ipAddress,
        lastUsedAt: sessions.lastUsedAt,
        expiresAt: sessions.expiresAt,
        createdAt: sessions.createdAt,
      })
      .from(sessions)
      .where(activeWhere)
      .orderBy(desc(sessions.lastUsedAt))
      .limit(10),
  ]);

  return {
    ...row,
    activeSessionCount: sessionCountRow?.total ?? 0,
    activeSessions,
  };
}

/**
 * Creates a new user and profile using DEFAULT_USER_PASSWORD from the environment.
 */
export async function createUser(input: CreateUserInput): Promise<UserMutationResult> {
  let defaultPassword: string;
  try {
    defaultPassword = resolveDefaultUserPassword();
  } catch (err) {
    return {
      ok: false,
      status: 500,
      error:
        err instanceof Error
          ? err.message
          : 'Kata sandi bawaan pengguna belum dikonfigurasi pada server.',
    };
  }

  const passwordHash = await hashPassword(defaultPassword);
  const baseSlug = slugifyFullName(input.fullName);

  for (let attempt = 1; attempt <= MAX_SLUG_RETRY_ATTEMPTS; attempt += 1) {
    try {
      const createdSlug = await db.transaction(async (tx) => {
        const slug =
          attempt === 1
            ? await generateUniqueSlug(tx, input.fullName)
            : `${baseSlug}-${crypto.randomBytes(3).toString('hex')}`;

        const [newUser] = await tx
          .insert(users)
          .values({
            username: input.username,
            email: input.email,
            passwordHash,
            role: input.role,
            isActive: true,
          })
          .returning({ id: users.id });

        await tx.insert(userProfiles).values({
          userId: newUser.id,
          fullName: input.fullName,
          slug,
          gender: input.gender,
          nip: input.nip,
          employeeType: input.employeeType,
          department: input.department,
          position: input.position,
          phone: input.phone,
        });

        return slug;
      });

      return {
        ok: true,
        slug: createdSlug,
        message: `Pengguna ${input.fullName} berhasil ditambahkan dengan kata sandi bawaan sistem.`,
      };
    } catch (err) {
      if (isSlugUniqueConflict(err) && attempt < MAX_SLUG_RETRY_ATTEMPTS) {
        continue;
      }

      const conflict = getUniqueConstraintFieldError(err);
      if (conflict) {
        return {
          ok: false,
          status: 400,
          error: conflict.message,
          fieldErrors: { [conflict.field]: conflict.message },
        };
      }

      throw err;
    }
  }

  throw new Error('Gagal menghasilkan slug unik pengguna.');
}

/**
 * Updates only the 4 admin-editable employment fields (NIP, employeeType, department, position).
 */
export async function updateUserEmployment(input: EditUserInput): Promise<UserMutationResult> {
  try {
    const updated = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select({ id: users.id, fullName: userProfiles.fullName })
        .from(users)
        .innerJoin(userProfiles, eq(userProfiles.userId, users.id))
        .where(
          and(eq(users.id, input.userId), isNull(users.deletedAt), isNull(userProfiles.deletedAt))
        )
        .limit(1);

      if (!existing) return null;

      await tx
        .update(userProfiles)
        .set({
          nip: input.nip,
          employeeType: input.employeeType,
          department: input.department,
          position: input.position,
          updatedAt: Date.now(),
        })
        .where(and(eq(userProfiles.userId, input.userId), isNull(userProfiles.deletedAt)));

      return existing;
    });

    if (!updated) {
      return { ok: false, status: 404, error: 'Pengguna tidak ditemukan atau telah dihapus.' };
    }

    return {
      ok: true,
      message: `Data kepegawaian ${updated.fullName} berhasil diperbarui.`,
    };
  } catch (err) {
    const conflict = getUniqueConstraintFieldError(err);
    if (conflict) {
      return {
        ok: false,
        status: 400,
        error: conflict.message,
        fieldErrors: { [conflict.field]: conflict.message },
      };
    }

    throw err;
  }
}

/**
 * Resets a user's password to DEFAULT_USER_PASSWORD and revokes all of their active sessions.
 */
export async function resetUserPassword(
  userId: string,
  actorUserId: string
): Promise<UserMutationResult> {
  if (userId === actorUserId) {
    return {
      ok: false,
      status: 400,
      error: 'Anda tidak dapat mereset kata sandi akun Anda sendiri dari halaman ini.',
    };
  }

  let defaultPassword: string;
  try {
    defaultPassword = resolveDefaultUserPassword();
  } catch (err) {
    return {
      ok: false,
      status: 500,
      error:
        err instanceof Error
          ? err.message
          : 'Kata sandi bawaan pengguna belum dikonfigurasi pada server.',
    };
  }

  const passwordHash = await hashPassword(defaultPassword);
  const now = Date.now();

  const target = await db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ id: users.id, fullName: userProfiles.fullName })
      .from(users)
      .innerJoin(userProfiles, eq(userProfiles.userId, users.id))
      .where(and(eq(users.id, userId), isNull(users.deletedAt), isNull(userProfiles.deletedAt)))
      .limit(1);

    if (!existing) return null;

    await tx
      .update(users)
      .set({ passwordHash, updatedAt: now })
      .where(and(eq(users.id, userId), isNull(users.deletedAt)));

    await revokeAllUserSessions(userId, now, tx);
    return existing;
  });

  if (!target) {
    return { ok: false, status: 404, error: 'Pengguna tidak ditemukan atau telah dihapus.' };
  }

  return {
    ok: true,
    message: `Kata sandi ${target.fullName} berhasil direset ke kata sandi bawaan dan semua sesi aktif diakhiri.`,
  };
}

/**
 * Toggles a user's active status with self-lockout and last-admin protections.
 * Revokes all active sessions when deactivating an account.
 */
export async function setUserActiveStatus(
  userId: string,
  isActive: boolean,
  actorUserId: string
): Promise<UserMutationResult> {
  if (userId === actorUserId && !isActive) {
    return {
      ok: false,
      status: 400,
      error: 'Anda tidak dapat menonaktifkan akun Anda sendiri.',
    };
  }

  const now = Date.now();
  const outcome = await db.transaction(async (tx) => {
    const [existing] = await tx
      .select({
        id: users.id,
        role: users.role,
        isActive: users.isActive,
        fullName: userProfiles.fullName,
      })
      .from(users)
      .innerJoin(userProfiles, eq(userProfiles.userId, users.id))
      .where(and(eq(users.id, userId), isNull(users.deletedAt), isNull(userProfiles.deletedAt)))
      .limit(1);

    if (!existing) {
      return { kind: 'not_found' as const };
    }

    if (!isActive && existing.role === 'admin' && existing.isActive) {
      const adminCount = await countActiveAdminsLocked(tx);
      if (adminCount <= 1) {
        return { kind: 'last_admin' as const };
      }
    }

    await tx
      .update(users)
      .set({ isActive, updatedAt: now })
      .where(and(eq(users.id, userId), isNull(users.deletedAt)));

    if (!isActive) {
      await revokeAllUserSessions(userId, now, tx);
    }

    return { kind: 'ok' as const, fullName: existing.fullName };
  });

  if (outcome.kind === 'not_found') {
    return { ok: false, status: 404, error: 'Pengguna tidak ditemukan atau telah dihapus.' };
  }
  if (outcome.kind === 'last_admin') {
    return {
      ok: false,
      status: 400,
      error: 'Tidak dapat menonaktifkan satu-satunya administrator aktif.',
    };
  }

  return {
    ok: true,
    message: isActive
      ? `Akun ${outcome.fullName} berhasil diaktifkan kembali.`
      : `Akun ${outcome.fullName} telah dinonaktifkan dan seluruh sesi aktif diakhiri.`,
  };
}

/**
 * Soft-deletes a user and their profile while revoking all active sessions.
 * Prevents self-deletion and deleting the last active administrator.
 */
export async function softDeleteUser(
  userId: string,
  actorUserId: string
): Promise<UserMutationResult> {
  if (userId === actorUserId) {
    return {
      ok: false,
      status: 400,
      error: 'Anda tidak dapat menghapus akun Anda sendiri.',
    };
  }

  const now = Date.now();
  const outcome = await db.transaction(async (tx) => {
    const [existing] = await tx
      .select({
        id: users.id,
        role: users.role,
        isActive: users.isActive,
        fullName: userProfiles.fullName,
      })
      .from(users)
      .innerJoin(userProfiles, eq(userProfiles.userId, users.id))
      .where(and(eq(users.id, userId), isNull(users.deletedAt), isNull(userProfiles.deletedAt)))
      .limit(1);

    if (!existing) {
      return { kind: 'not_found' as const };
    }

    if (existing.role === 'admin' && existing.isActive) {
      const adminCount = await countActiveAdminsLocked(tx);
      if (adminCount <= 1) {
        return { kind: 'last_admin' as const };
      }
    }

    await tx
      .update(users)
      .set({ isActive: false, deletedAt: now, updatedAt: now })
      .where(and(eq(users.id, userId), isNull(users.deletedAt)));

    await tx
      .update(userProfiles)
      .set({ deletedAt: now, updatedAt: now })
      .where(and(eq(userProfiles.userId, userId), isNull(userProfiles.deletedAt)));

    await revokeAllUserSessions(userId, now, tx);

    return { kind: 'ok' as const, fullName: existing.fullName };
  });

  if (outcome.kind === 'not_found') {
    return { ok: false, status: 404, error: 'Pengguna tidak ditemukan atau telah dihapus.' };
  }
  if (outcome.kind === 'last_admin') {
    return {
      ok: false,
      status: 400,
      error: 'Tidak dapat menghapus satu-satunya administrator aktif.',
    };
  }

  return {
    ok: true,
    message: `Pengguna ${outcome.fullName} berhasil dihapus.`,
  };
}

export type ExecutedUserAction = {
  payload: UserActionData;
  status: 200 | 400 | 404 | 500;
};

/**
 * Validates and dispatches FormData intents for Admin User Management route actions.
 */
export async function executeUserAction(
  formData: FormData,
  actorUserId: string,
  allowedIntents: readonly UserActionIntent[]
): Promise<ExecutedUserAction> {
  const rawIntent = String(formData.get('intent') ?? '');
  const intent = allowedIntents.find((item) => item === rawIntent);

  if (!intent) {
    return {
      status: 400,
      payload: {
        ok: false,
        intent: allowedIntents[0],
        error: 'Aksi pengguna tidak dikenal atau tidak diizinkan.',
      },
    };
  }

  if (intent === 'create') {
    const parsed = createUserSchema.safeParse({
      fullName: formData.get('fullName') ?? '',
      username: formData.get('username') ?? '',
      gender: formData.get('gender') ?? '',
      role: formData.get('role') ?? '',
      employeeType: formData.get('employeeType') ?? '',
      nip: formData.get('nip') ?? '',
      email: formData.get('email') ?? '',
      department: formData.get('department') ?? '',
      position: formData.get('position') ?? '',
      phone: formData.get('phone') ?? '',
    });

    if (!parsed.success) {
      return {
        status: 400,
        payload: {
          ok: false,
          intent,
          error: 'Mohon periksa kembali isian formulir pengguna.',
          fieldErrors: extractUserFieldErrors(parsed.error),
        },
      };
    }

    const result = await createUser(parsed.data);
    return result.ok
      ? { status: 200, payload: { ok: true, intent, message: result.message, slug: result.slug } }
      : {
          status: result.status,
          payload: { ok: false, intent, error: result.error, fieldErrors: result.fieldErrors },
        };
  }

  if (intent === 'edit') {
    const parsed = editUserSchema.safeParse({
      userId: formData.get('userId') ?? '',
      nip: formData.get('nip') ?? '',
      employeeType: formData.get('employeeType') ?? '',
      department: formData.get('department') ?? '',
      position: formData.get('position') ?? '',
    });

    if (!parsed.success) {
      return {
        status: 400,
        payload: {
          ok: false,
          intent,
          error: 'Mohon periksa kembali isian data kepegawaian.',
          fieldErrors: extractUserFieldErrors(parsed.error),
        },
      };
    }

    const result = await updateUserEmployment(parsed.data);
    return result.ok
      ? { status: 200, payload: { ok: true, intent, message: result.message } }
      : {
          status: result.status,
          payload: { ok: false, intent, error: result.error, fieldErrors: result.fieldErrors },
        };
  }

  if (intent === 'reset-password') {
    const parsed = userIdActionSchema.safeParse({ userId: formData.get('userId') ?? '' });
    if (!parsed.success) {
      return {
        status: 400,
        payload: { ok: false, intent, error: 'ID pengguna tidak valid.' },
      };
    }

    const result = await resetUserPassword(parsed.data.userId, actorUserId);
    return result.ok
      ? { status: 200, payload: { ok: true, intent, message: result.message } }
      : { status: result.status, payload: { ok: false, intent, error: result.error } };
  }

  if (intent === 'toggle-status') {
    const parsed = toggleUserStatusSchema.safeParse({
      userId: formData.get('userId') ?? '',
      isActive: formData.get('isActive') ?? '',
    });
    if (!parsed.success) {
      return {
        status: 400,
        payload: { ok: false, intent, error: 'Data pembaruan status akun tidak valid.' },
      };
    }

    const result = await setUserActiveStatus(parsed.data.userId, parsed.data.isActive, actorUserId);
    return result.ok
      ? { status: 200, payload: { ok: true, intent, message: result.message } }
      : { status: result.status, payload: { ok: false, intent, error: result.error } };
  }

  const parsed = userIdActionSchema.safeParse({ userId: formData.get('userId') ?? '' });
  if (!parsed.success) {
    return {
      status: 400,
      payload: { ok: false, intent, error: 'ID pengguna tidak valid.' },
    };
  }

  const result = await softDeleteUser(parsed.data.userId, actorUserId);
  return result.ok
    ? { status: 200, payload: { ok: true, intent, message: result.message } }
    : { status: result.status, payload: { ok: false, intent, error: result.error } };
}
