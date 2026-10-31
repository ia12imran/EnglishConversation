import * as SQLite from 'expo-sqlite';
import { MIGRATIONS, SCHEMA_VERSION } from './schema';
import { seedStarterPack } from './seed';

let databasePromise: Promise<SQLite.SQLiteDatabase> | null = null;
let initialized = false;
let initializationPromise: Promise<SQLite.SQLiteDatabase> | null = null;

export function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (!databasePromise) {
    databasePromise = SQLite.openDatabaseAsync('office-english.db');
  }
  return databasePromise;
}

async function migrate(db: SQLite.SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA foreign_keys = ON;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version;');
  let version = row?.user_version ?? 0;

  for (const migration of MIGRATIONS) {
    if (version < migration.version) {
      await db.execAsync(migration.sql);
      version = migration.version;
      await db.execAsync(`PRAGMA user_version = ${migration.version};`);
    }
  }

  if (version < SCHEMA_VERSION) {
    throw new Error(`Database upgrade failed. Current version: ${version}.`);
  }
}

export async function initializeDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (initialized) return getDatabase();
  if (initializationPromise) return initializationPromise;

  initializationPromise = (async () => {
    const db = await getDatabase();
    await migrate(db);
    await seedStarterPack(db);
    initialized = true;
    return db;
  })();

  try {
    return await initializationPromise;
  } catch (error) {
    initializationPromise = null;
    throw error;
  }
}

/** Test-only and reset helper. */
export async function closeDatabase(): Promise<void> {
  if (databasePromise) {
    const db = await databasePromise;
    await db.closeAsync();
  }
  databasePromise = null;
  initialized = false;
  initializationPromise = null;
}
