import * as SQLite from 'expo-sqlite';
import { MIGRATIONS, SCHEMA_VERSION } from './schema';
import { seedStarterPack } from './seed';

const DATABASE_NAME = 'office-english.db';
const MEMORY_DATABASE_NAME = ':memory:';
const OPFS_OPEN_ATTEMPTS = 3;

let databasePromise: Promise<SQLite.SQLiteDatabase> | null = null;
let initialized = false;
let initializationPromise: Promise<SQLite.SQLiteDatabase> | null = null;
let usingMemoryFallback = false;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Chrome/Edge can throw this if another tab, a reload, or a worker still holds
 * an OPFS sync access handle for the same SQLite file.
 */
function isOpfsLockError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  const name = error instanceof Error ? error.name : '';
  const text = `${name} ${message}`.toLowerCase();

  return (
    text.includes('createsyncaccesshandle') ||
    text.includes('access handles cannot be created') ||
    text.includes('another open access handle') ||
    text.includes('writable stream associated with the same file') ||
    text.includes('nomodificationallowederror') ||
    text.includes('could not acquire a lock') ||
    text.includes('invalid vfs state')
  );
}

async function openPersistentDatabase(): Promise<SQLite.SQLiteDatabase> {
  return SQLite.openDatabaseAsync(DATABASE_NAME);
}

/**
 * Opens the persistent OPFS database. A reload can briefly overlap the old
 * page's handles, so retry transient locks. If another tab owns the file, use a
 * separate in-memory database so this tab still works instead of crashing.
 */
async function openDatabaseResilient(): Promise<SQLite.SQLiteDatabase> {
  for (let attempt = 0; attempt < OPFS_OPEN_ATTEMPTS; attempt += 1) {
    try {
      return await openPersistentDatabase();
    } catch (error) {
      if (!isOpfsLockError(error)) throw error;

      if (attempt < OPFS_OPEN_ATTEMPTS - 1) {
        await sleep(180 * (attempt + 1));
        continue;
      }

      // Last resort for this session. Data stays in memory and is not shared
      // with other tabs. Seeding/migrations below still create a complete app.
      usingMemoryFallback = true;
      return SQLite.openDatabaseAsync(MEMORY_DATABASE_NAME, { useNewConnection: true });
    }
  }

  // Unreachable; keeps TypeScript happy.
  throw new Error('Could not open the database.');
}

export function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (!databasePromise) {
    databasePromise = openDatabaseResilient().catch((error: unknown) => {
      // Never cache a rejected open attempt. "Try again" must start clean.
      databasePromise = null;
      usingMemoryFallback = false;
      throw error;
    });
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

async function closeCurrentDatabase(): Promise<void> {
  const currentPromise = databasePromise;
  databasePromise = null;
  initialized = false;

  try {
    const current = await currentPromise;
    if (current) await current.closeAsync();
  } catch {
    // The current database may already be locked or unusable; ignore cleanup errors.
  }
}

async function openMemoryDatabaseAndInitialize(): Promise<SQLite.SQLiteDatabase> {
  const memory = await SQLite.openDatabaseAsync(MEMORY_DATABASE_NAME, { useNewConnection: true });
  databasePromise = Promise.resolve(memory);
  await migrate(memory);
  await seedStarterPack(memory);
  initialized = true;
  return memory;
}

export async function initializeDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (initialized) return getDatabase();
  if (initializationPromise) return initializationPromise;

  initializationPromise = (async () => {
    try {
      const db = await getDatabase();
      await migrate(db);
      await seedStarterPack(db);
      initialized = true;
      return db;
    } catch (error) {
      // OPFS can reject after open succeeds (for example, `Invalid VFS state`
      // when another tab owns the file). Fall back to a private session DB
      // instead of showing a database error.
      if (!isOpfsLockError(error) || usingMemoryFallback) throw error;

      await closeCurrentDatabase();
      usingMemoryFallback = true;
      return openMemoryDatabaseAndInitialize();
    }
  })();

  try {
    return await initializationPromise;
  } catch (error) {
    initializationPromise = null;
    initialized = false;
    throw error;
  }
}

/** True when this session fell back to a non-persistent in-memory database. */
export function isUsingMemoryFallback(): boolean {
  return usingMemoryFallback;
}

/** Test-only and reset helper. */
export async function closeDatabase(): Promise<void> {
  if (databasePromise) {
    try {
      const db = await databasePromise;
      await db.closeAsync();
    } finally {
      databasePromise = null;
      initialized = false;
      initializationPromise = null;
      usingMemoryFallback = false;
    }
    return;
  }

  initialized = false;
  initializationPromise = null;
  usingMemoryFallback = false;
}
