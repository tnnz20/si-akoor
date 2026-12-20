import { getScriptDb } from './db';
import { seedAdmin } from './seed-admin';
import { seedEmployees } from './seed-employees';

async function runMasterSeed() {
  console.log('🚀 Starting database seeding...\n');
  const scriptDb = await getScriptDb();

  try {
    await seedAdmin(scriptDb);
    console.log('');

    await seedEmployees(scriptDb);
    console.log('');

    console.log('🎉 All seeders executed successfully!');
  } catch (err) {
    console.error('❌ Seeding failed:', err);
    process.exitCode = 1;
  } finally {
    await scriptDb.close();
  }
}

runMasterSeed();
