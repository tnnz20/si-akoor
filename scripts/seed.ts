import { type ScriptDb, getScriptDb } from './db';
import { seedAdmin } from './seed-admin';
import { seedApel } from './seed-apel';
import { loadEmployeesFromCsv, resolveEmployeesCsvPath, seedEmployees } from './seed-employees';
import { seedSurveys } from './seed-surveys';
import {
  DEFAULT_ADMIN_PASSWORD,
  DEFAULT_USER_PASSWORD,
  isRemoteOrProduction,
  resolveSeedPassword,
} from './seed-user';

async function runMasterSeed() {
  console.log('🚀 Starting database seeding...\n');
  let scriptDb: ScriptDb | null = null;

  try {
    // Fail fast before opening DB/SSH connections when remote/prod env or CSV data is invalid.
    resolveSeedPassword('ADMIN_PASSWORD', DEFAULT_ADMIN_PASSWORD);
    const { filePath, isBundledSample } = resolveEmployeesCsvPath();
    const shouldSeedEmployees =
      !isRemoteOrProduction() || !isBundledSample || process.argv.includes('--allow-sample-seed');

    const employees = shouldSeedEmployees
      ? (() => {
          resolveSeedPassword('DEFAULT_USER_PASSWORD', DEFAULT_USER_PASSWORD);
          return loadEmployeesFromCsv(filePath);
        })()
      : null;

    scriptDb = await getScriptDb();
    await seedAdmin(scriptDb);
    console.log('');

    if (employees) {
      await seedEmployees(scriptDb, { filePath, employees });
    } else {
      console.log(
        '⏭️ Skipping bundled sample employee accounts with --ssh or NODE_ENV=production. Pass --file <path/to/employees.csv> for real data or --allow-sample-seed for demo accounts.'
      );
    }
    console.log('');

    const shouldSeedSurveys =
      !isRemoteOrProduction() || process.argv.includes('--allow-sample-seed');
    if (shouldSeedSurveys) {
      await seedSurveys(scriptDb);
    } else {
      console.log(
        '⏭️ Skipping sample survey responses with --ssh or NODE_ENV=production. Pass --allow-sample-seed for demo surveys.'
      );
    }
    console.log('');

    const shouldSeedApel = !isRemoteOrProduction() || process.argv.includes('--allow-sample-seed');
    if (shouldSeedApel) {
      await seedApel(scriptDb);
    } else {
      console.log(
        '⏭️ Skipping sample apel sessions with --ssh or NODE_ENV=production. Pass --allow-sample-seed for demo apel sessions.'
      );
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
