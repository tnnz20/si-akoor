import { and, eq, isNull, sql } from 'drizzle-orm';

import { userProfiles, users } from '../app/db/schema/schema';
import { hashPassword } from '../app/lib/password.server';
import { type ScriptDb, getScriptDb } from './db';

export async function seedAdmin(context?: ScriptDb) {
  const ownContext = !context ? await getScriptDb() : null;
  const db = context?.db ?? ownContext!.db;

  try {
    const adminUsername = (process.env.ADMIN_USERNAME || 'admin').trim().toLowerCase();
    const rawEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const adminEmail = rawEmail === undefined ? 'admin@siakoor.tapinkab.go.id' : rawEmail || null;
    const adminPassword = process.env.ADMIN_PASSWORD || 'admin123';
    const adminName = process.env.ADMIN_NAME || 'Administrator Si-Akoor';
    const adminNip = process.env.ADMIN_NIP?.trim() || null;

    console.log(`🌱 Seeding admin account (${adminUsername})...`);

    const passwordHash = hashPassword(adminPassword);

    const [existingUser] = await db
      .select({ id: users.id })
      .from(users)
      .where(and(sql`lower(${users.username}) = ${adminUsername}`, isNull(users.deletedAt)))
      .limit(1);

    let userId: string;

    if (existingUser) {
      console.log(`ℹ️ Admin user already exists (ID: ${existingUser.id}), updating credentials...`);
      userId = existingUser.id;
      await db
        .update(users)
        .set({
          username: adminUsername,
          email: adminEmail,
          passwordHash,
          role: 'admin',
          isActive: true,
          updatedAt: new Date(),
        })
        .where(eq(users.id, userId));
    } else {
      console.log('➕ Creating new admin user record...');
      const [newUser] = await db
        .insert(users)
        .values({
          username: adminUsername,
          email: adminEmail,
          passwordHash,
          role: 'admin',
          isActive: true,
        })
        .returning({ id: users.id });
      userId = newUser.id;
    }

    const [existingProfile] = await db
      .select({ id: userProfiles.id })
      .from(userProfiles)
      .where(eq(userProfiles.userId, userId))
      .limit(1);

    if (existingProfile) {
      await db
        .update(userProfiles)
        .set({
          fullName: adminName,
          slug: adminUsername,
          gender: 'male',
          nip: adminNip,
          employeeType: 'pns',
          department: null,
          position: 'System Administrator',
          deletedAt: null,
          updatedAt: new Date(),
        })
        .where(eq(userProfiles.id, existingProfile.id));
    } else {
      await db.insert(userProfiles).values({
        userId,
        fullName: adminName,
        slug: adminUsername,
        gender: 'male',
        nip: adminNip,
        employeeType: 'pns',
        department: null,
        position: 'System Administrator',
      });
    }

    console.log(`✅ Admin seeded successfully: ${adminUsername}`);
  } finally {
    if (ownContext) {
      await ownContext.close();
    }
  }
}

if (process.argv[1]?.includes('seed-admin')) {
  seedAdmin()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('❌ Failed to seed admin:', err);
      process.exit(1);
    });
}
