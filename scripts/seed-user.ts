import { and, eq, isNull, sql } from 'drizzle-orm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  type Department,
  type EmployeeType,
  type Gender,
  type UserRole,
  userProfiles,
  users,
} from '../app/db/schema/schema';
import { hashPassword } from '../app/lib/password.server';
import type { ScriptDb } from './db';

export type SeedUserInput = {
  username: string;
  email: string | null;
  password: string;
  role: UserRole;
  fullName: string;
  slug: string;
  gender: Gender;
  nip: string | null;
  employeeType: EmployeeType;
  department: Department | null;
  position: string | null;
  phone: string | null;
};

export type UpsertSeedUserResult = {
  userId: string;
  status: 'created' | 'updated' | 'profile-repaired' | 'skipped';
};

export function isRemoteOrProduction(): boolean {
  return process.argv.includes('--ssh') || process.env.NODE_ENV === 'production';
}

export function isMainModule(metaUrl: string): boolean {
  const entry = process.argv[1];
  if (!entry) return false;

  const resolvedEntry = path.resolve(entry);
  const resolvedModule = path.resolve(fileURLToPath(metaUrl));
  if (process.platform === 'win32') {
    return resolvedEntry.toLowerCase() === resolvedModule.toLowerCase();
  }
  return resolvedEntry === resolvedModule;
}

export function resolveSeedPassword(envVarName: string, devFallback: string): string {
  const value = process.env[envVarName];
  if (value && value.trim().length > 0) {
    return value;
  }

  if (isRemoteOrProduction()) {
    throw new Error(
      `${envVarName} must be explicitly set (non-empty) when running with --ssh or NODE_ENV=production.`
    );
  }

  return devFallback;
}

export async function upsertSeedUser(
  db: ScriptDb['db'],
  input: SeedUserInput,
  options?: { forceUpdate?: boolean }
): Promise<UpsertSeedUserResult> {
  const forceUpdate = options?.forceUpdate === true;
  const normalizedUsername = input.username.trim().toLowerCase();
  const normalizedEmail = input.email?.trim().toLowerCase() || null;
  const normalizedSlug = input.slug.trim().toLowerCase();
  const normalizedFullName = input.fullName.trim();
  const normalizedNip = input.nip?.trim() || null;
  const normalizedPosition = input.position?.trim() || null;
  const normalizedPhone = input.phone?.trim() || null;

  return db.transaction(async (tx) => {
    const [existingUser] = await tx
      .select({ id: users.id })
      .from(users)
      .where(and(sql`lower(${users.username}) = ${normalizedUsername}`, isNull(users.deletedAt)))
      .limit(1);

    if (!existingUser) {
      const passwordHash = await hashPassword(input.password);
      const [newUser] = await tx
        .insert(users)
        .values({
          username: normalizedUsername,
          email: normalizedEmail,
          passwordHash,
          role: input.role,
          isActive: true,
        })
        .returning({ id: users.id });

      await tx.insert(userProfiles).values({
        userId: newUser.id,
        fullName: normalizedFullName,
        slug: normalizedSlug,
        gender: input.gender,
        nip: normalizedNip,
        employeeType: input.employeeType,
        department: input.department,
        position: normalizedPosition,
        phone: normalizedPhone,
      });

      return { userId: newUser.id, status: 'created' };
    }

    const userId = existingUser.id;
    const [existingProfile] = await tx
      .select({ id: userProfiles.id })
      .from(userProfiles)
      .where(eq(userProfiles.userId, userId))
      .limit(1);

    if (!forceUpdate) {
      if (existingProfile) {
        return { userId, status: 'skipped' };
      }

      await tx.insert(userProfiles).values({
        userId,
        fullName: normalizedFullName,
        slug: normalizedSlug,
        gender: input.gender,
        nip: normalizedNip,
        employeeType: input.employeeType,
        department: input.department,
        position: normalizedPosition,
        phone: normalizedPhone,
      });

      return { userId, status: 'profile-repaired' };
    }

    const passwordHash = await hashPassword(input.password);
    const now = Date.now();

    await tx
      .update(users)
      .set({
        username: normalizedUsername,
        email: normalizedEmail,
        passwordHash,
        role: input.role,
        isActive: true,
        updatedAt: now,
      })
      .where(eq(users.id, userId));

    if (existingProfile) {
      await tx
        .update(userProfiles)
        .set({
          fullName: normalizedFullName,
          slug: normalizedSlug,
          gender: input.gender,
          nip: normalizedNip,
          employeeType: input.employeeType,
          department: input.department,
          position: normalizedPosition,
          phone: normalizedPhone,
          deletedAt: null,
          updatedAt: now,
        })
        .where(eq(userProfiles.id, existingProfile.id));
    } else {
      await tx.insert(userProfiles).values({
        userId,
        fullName: normalizedFullName,
        slug: normalizedSlug,
        gender: input.gender,
        nip: normalizedNip,
        employeeType: input.employeeType,
        department: input.department,
        position: normalizedPosition,
        phone: normalizedPhone,
      });
    }

    return { userId, status: 'updated' };
  });
}
