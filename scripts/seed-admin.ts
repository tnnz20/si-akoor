import { type ScriptDb, getScriptDb } from './db';
import {
  DEFAULT_ADMIN_PASSWORD,
  isMainModule,
  resolveSeedPassword,
  upsertSeedUser,
} from './seed-user';

export async function seedAdmin(context?: ScriptDb) {
  const adminUsername = process.env.ADMIN_USERNAME?.trim().toLowerCase() || 'admin';
  const rawEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const adminEmail = rawEmail === undefined ? 'admin@siakoor.tapinkab.go.id' : rawEmail || null;
  const adminPassword = resolveSeedPassword('ADMIN_PASSWORD', DEFAULT_ADMIN_PASSWORD);
  const adminName = process.env.ADMIN_NAME?.trim() || 'Administrator Si-Akoor';
  const adminNip = process.env.ADMIN_NIP?.trim() || null;
  const forceUpdate = process.argv.includes('--force-update');

  let ownContext: ScriptDb | null = null;
  const scriptDb = context ?? (ownContext = await getScriptDb());

  try {
    console.log(`🌱 Seeding admin account (${adminUsername})...`);

    const result = await upsertSeedUser(
      scriptDb.db,
      {
        username: adminUsername,
        email: adminEmail,
        password: adminPassword,
        role: 'admin',
        fullName: adminName,
        slug: adminUsername,
        gender: 'male',
        nip: adminNip,
        employeeType: 'pns',
        department: null,
        position: 'System Administrator',
        phone: null,
      },
      { forceUpdate }
    );

    if (result.status === 'created') {
      console.log(`✅ Admin created: ${adminUsername} (ID: ${result.userId})`);
    } else if (result.status === 'updated') {
      console.log(`✅ Admin updated via --force-update: ${adminUsername} (ID: ${result.userId})`);
    } else if (result.status === 'profile-repaired') {
      console.log(
        `✅ Admin profile repaired (credentials preserved): ${adminUsername} (ID: ${result.userId})`
      );
    } else {
      console.log(
        `ℹ️ Admin already exists (ID: ${result.userId}), skipping overwrite. Pass --force-update to reset from .env.`
      );
    }
  } finally {
    if (ownContext) {
      await ownContext.close();
    }
  }
}

if (isMainModule(import.meta.url)) {
  seedAdmin().catch((err) => {
    console.error('❌ Failed to seed admin:', err);
    process.exitCode = 1;
  });
}
