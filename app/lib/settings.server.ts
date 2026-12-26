import { db } from '@/db/index.server';
import { userProfiles, users } from '@/db/schema/schema';
import {
  type ChangePasswordInput,
  extractSettingsFieldErrors,
  updateAdminProfileSchema,
  updateEmployeeProfileSchema,
} from '@/schema/settings';
import { and, eq, isNull } from 'drizzle-orm';

import { hashPassword, verifyPassword } from '@/lib/password.server';
import { revokeAllUserSessions } from '@/lib/session.server';
import { getUniqueConstraintFieldError } from '@/lib/users.server';

import type { AuthUserIdentity } from '@/types/auth';
import type { SelfProfileData, SettingsFieldErrors } from '@/types/settings';

export async function getSelfProfile(userId: string): Promise<SelfProfileData | null> {
  const [row] = await db
    .select({
      id: users.id,
      username: users.username,
      email: users.email,
      role: users.role,
      fullName: userProfiles.fullName,
      gender: userProfiles.gender,
      nip: userProfiles.nip,
      employeeType: userProfiles.employeeType,
      department: userProfiles.department,
      position: userProfiles.position,
      phone: userProfiles.phone,
      lastLoginAt: users.lastLoginAt,
    })
    .from(users)
    .innerJoin(userProfiles, eq(userProfiles.userId, users.id))
    .where(
      and(
        eq(users.id, userId),
        eq(users.isActive, true),
        isNull(users.deletedAt),
        isNull(userProfiles.deletedAt)
      )
    )
    .limit(1);

  return row ?? null;
}

type UpdateSelfProfileResult =
  | { ok: true; message: string; identity: AuthUserIdentity }
  | { ok: false; status: 400 | 404 | 500; error: string; fieldErrors?: SettingsFieldErrors };

/**
 * Updates the authenticated user's own profile.
 * Verifies role against live PostgreSQL state so employee requests can never modify
 * restricted account/HR fields (username, nip, employeeType, department, position).
 * Keeps slug stable so existing /dashboard/users/:slug links remain valid.
 */
export async function updateSelfProfile(
  userId: string,
  rawPayload: Record<string, unknown>
): Promise<UpdateSelfProfileResult> {
  const [liveUser] = await db
    .select({
      id: users.id,
      role: users.role,
      username: users.username,
      email: users.email,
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
        eq(users.id, userId),
        eq(users.isActive, true),
        isNull(users.deletedAt),
        isNull(userProfiles.deletedAt)
      )
    )
    .limit(1);

  if (!liveUser) {
    return {
      ok: false,
      status: 404,
      error: 'Akun pengguna tidak ditemukan atau sudah dinonaktifkan.',
    };
  }

  const now = Date.now();

  try {
    if (liveUser.role === 'admin') {
      const parsed = updateAdminProfileSchema.safeParse(rawPayload);
      if (!parsed.success) {
        return {
          ok: false,
          status: 400,
          error: 'Mohon periksa kembali isian profil Anda.',
          fieldErrors: extractSettingsFieldErrors(parsed.error),
        };
      }

      const data = parsed.data;
      await db.transaction(async (tx) => {
        await tx
          .update(users)
          .set({
            username: data.username,
            email: data.email,
            updatedAt: now,
          })
          .where(eq(users.id, userId));

        await tx
          .update(userProfiles)
          .set({
            fullName: data.fullName,
            gender: data.gender,
            phone: data.phone,
            nip: data.nip,
            employeeType: data.employeeType,
            department: data.department,
            position: data.position,
            updatedAt: now,
          })
          .where(eq(userProfiles.userId, userId));
      });

      return {
        ok: true,
        message: 'Profil akun berhasil diperbarui.',
        identity: {
          id: liveUser.id,
          username: data.username,
          email: data.email,
          role: liveUser.role,
          fullName: data.fullName,
          slug: liveUser.slug,
          nip: data.nip,
          employeeType: data.employeeType,
          department: data.department,
          position: data.position,
          avatarUrl: liveUser.avatarUrl,
        },
      };
    }

    const parsed = updateEmployeeProfileSchema.safeParse(rawPayload);
    if (!parsed.success) {
      return {
        ok: false,
        status: 400,
        error: 'Mohon periksa kembali isian profil Anda.',
        fieldErrors: extractSettingsFieldErrors(parsed.error),
      };
    }

    const data = parsed.data;
    await db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({
          email: data.email,
          updatedAt: now,
        })
        .where(eq(users.id, userId));

      await tx
        .update(userProfiles)
        .set({
          fullName: data.fullName,
          gender: data.gender,
          phone: data.phone,
          updatedAt: now,
        })
        .where(eq(userProfiles.userId, userId));
    });

    return {
      ok: true,
      message: 'Profil akun berhasil diperbarui.',
      identity: {
        id: liveUser.id,
        username: liveUser.username,
        email: data.email,
        role: liveUser.role,
        fullName: data.fullName,
        slug: liveUser.slug,
        nip: liveUser.nip,
        employeeType: liveUser.employeeType,
        department: liveUser.department,
        position: liveUser.position,
        avatarUrl: liveUser.avatarUrl,
      },
    };
  } catch (error) {
    const uniqueError = getUniqueConstraintFieldError(error);
    if (uniqueError) {
      return {
        ok: false,
        status: 400,
        error: uniqueError.message,
        fieldErrors: { [uniqueError.field]: uniqueError.message },
      };
    }

    return {
      ok: false,
      status: 500,
      error: 'Terjadi kesalahan saat menyimpan perubahan profil.',
    };
  }
}

type ChangeSelfPasswordResult =
  { ok: true } | { ok: false; status: 400 | 404; error: string; fieldErrors?: SettingsFieldErrors };

/**
 * Verifies the current password, updates the scrypt password hash, and revokes
 * every active session belonging to the user within a single transaction.
 */
export async function changeSelfPassword(
  userId: string,
  input: ChangePasswordInput
): Promise<ChangeSelfPasswordResult> {
  const [userRow] = await db
    .select({
      id: users.id,
      passwordHash: users.passwordHash,
    })
    .from(users)
    .where(and(eq(users.id, userId), eq(users.isActive, true), isNull(users.deletedAt)))
    .limit(1);

  if (!userRow) {
    return {
      ok: false,
      status: 404,
      error: 'Akun pengguna tidak ditemukan atau sudah dinonaktifkan.',
    };
  }

  const isCurrentValid = await verifyPassword(input.currentPassword, userRow.passwordHash);
  if (!isCurrentValid) {
    return {
      ok: false,
      status: 400,
      error: 'Kata sandi saat ini tidak sesuai.',
      fieldErrors: { currentPassword: 'Kata sandi saat ini tidak sesuai.' },
    };
  }

  const newHash = await hashPassword(input.newPassword);
  const now = Date.now();

  await db.transaction(async (tx) => {
    await tx
      .update(users)
      .set({
        passwordHash: newHash,
        updatedAt: now,
      })
      .where(eq(users.id, userId));

    await revokeAllUserSessions(userId, now, tx);
  });

  return { ok: true };
}
