import { migrate } from 'drizzle-orm/postgres-js/migrator';

import { type ScriptDb, getScriptDb } from './db';

async function runMigrations() {
  let scriptDb: ScriptDb | null = null;

  try {
    scriptDb = await getScriptDb();
    console.log('⏳ Running Drizzle migrations...');
    await migrate(scriptDb.db, { migrationsFolder: './app/db/migrations' });
    console.log('🎉 Migrations completed successfully!');
  } catch (err) {
    console.error('❌ Migration failed:', err);
    process.exitCode = 1;
  } finally {
    if (scriptDb) {
      await scriptDb.close();
    }
  }
}

runMigrations().catch((err) => {
  console.error('❌ Migration runner failed:', err);
  process.exitCode = 1;
});
