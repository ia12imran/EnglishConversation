import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as SQLite from 'expo-sqlite';

vi.mock('expo-sqlite', () => ({
  openDatabaseAsync: vi.fn(),
}));

const openMock = vi.mocked(SQLite.openDatabaseAsync);

import {
  closeDatabase,
  getDatabase,
  isUsingMemoryFallback,
} from './database';

const fakeDb = { id: 'fake' } as unknown as SQLite.SQLiteDatabase;
const memoryDb = { id: 'memory' } as unknown as SQLite.SQLiteDatabase;

const opfsLockError = new Error(
  "Failed to execute 'createSyncAccessHandle' on 'FileSystemFileHandle': Access Handles cannot be created if there is another open Access Handle or Writable stream associated with the same file.",
);

beforeEach(async () => {
  await closeDatabase().catch(() => undefined);
  openMock.mockReset();
});

describe('database opening resilience', () => {
  it('retries a transient OPFS lock and then opens the persistent database', async () => {
    openMock.mockRejectedValueOnce(opfsLockError).mockResolvedValueOnce(fakeDb);

    const db = await getDatabase();

    expect(db).toBe(fakeDb);
    expect(openMock).toHaveBeenCalledTimes(2);
    expect(openMock).toHaveBeenNthCalledWith(1, 'office-english.db');
    expect(openMock).toHaveBeenNthCalledWith(2, 'office-english.db');
    expect(isUsingMemoryFallback()).toBe(false);
  });

  it('falls back to an in-memory database when persistent OPFS is still locked', async () => {
    openMock.mockImplementation(async (name: string) => {
      if (name === ':memory:') return memoryDb;
      throw opfsLockError;
    });

    const db = await getDatabase();

    expect(db).toBe(memoryDb);
    expect(isUsingMemoryFallback()).toBe(true);
    expect(openMock).toHaveBeenCalledTimes(4);
    expect(openMock).toHaveBeenLastCalledWith(':memory:', { useNewConnection: true });
  });

  it('does not cache a rejected open attempt', async () => {
    openMock.mockRejectedValueOnce(new Error('temporary')).mockResolvedValueOnce(fakeDb);

    await expect(getDatabase()).rejects.toThrow('temporary');

    const db = await getDatabase();
    expect(db).toBe(fakeDb);
    expect(openMock).toHaveBeenCalledTimes(2);
  });

  it('clears memory-fallback state on close', async () => {
    openMock.mockImplementation(async (name: string) => {
      if (name === ':memory:') return memoryDb;
      throw opfsLockError;
    });

    await getDatabase();
    expect(isUsingMemoryFallback()).toBe(true);

    memoryDb.closeAsync = vi.fn(async () => undefined);
    await closeDatabase();

    expect(isUsingMemoryFallback()).toBe(false);
  });
});
