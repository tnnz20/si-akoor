import { type ScriptDb, getScriptDb } from './db';
import { seedAdmin } from './seed-admin';
import { seedEmployees } from './seed-employees';
import { isRemoteOrProduction, resolveSeedPassword } from './seed-user';

async function runMasterSeed() {
  console.log('🚀 Starting database seeding...\n');
  let scriptDb: ScriptDb | null = null;

  try {
    // Fail fast before opening DB/SSH connections when remote/prod password env is missing.
    resolveSeedPassword('ADMIN_PASSWORD', 'admin123');
    scriptDb = await getScriptDb();
    await seedAdmin(scriptDb);
    console.log('');

    if (isRemoteOrProduction() && !process.argv.includes('--allow-sample-seed')) {
      console.log(
        '⏭️ Skipping sample employee accounts with --ssh or NODE_ENV=production. Pass --allow-sample-seed to include demo accounts.'
      );
    } else {
      await seedEmployees(scriptDb);
    }
    console.log('');

    console.log('🎉 All seeders executed successfully!');
  } catch (err) {
    console.error('❌ Seeding failed:', err);
    process.exitCode = 1;
  } finally {
    if (scriptDb) {
      await scriptDb.close();
    }
  }
}

runMasterSeed().catch((err) => {
  console.error('❌ Seed runner failed:', err);
  process.exitCode = 1;
});
