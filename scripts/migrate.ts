import { migrate } from 'drizzle-orm/postgres-js/migrator';

import { getScriptDb } from './db';

async function runMigrations() {
  const scriptDb = await getScriptDb();

  try {
    console.log('⏳ Running Drizzle migrations...');
    await migrate(scriptDb.db, { migrationsFolder: './app/db/migrations' });
    console.log('🎉 Migrations completed successfully!');
  } catch (err) {
    console.error('❌ Migration failed:', err);
    process.exitCode = 1;
  } finally {
    await scriptDb.close();
  }
}

runMigrations();
