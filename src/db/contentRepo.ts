import type { AppSettings, Collection } from '../types';
import { DEFAULT_SETTINGS, DAILY_TARGET_OPTIONS, TTS_RATE_OPTIONS } from '../constants';
import { getDatabase } from './database';

export async function getSettings(): Promise<AppSettings> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM app_settings');
  const map = new Map(rows.map((row) => [row.key, row.value]));
  const target = Number(map.get('dailyTarget'));
  const rate = Number(map.get('ttsRate'));
  const theme = map.get('theme');

  return {
    theme: theme === 'light' || theme === 'dark' || theme === 'system' ? theme : DEFAULT_SETTINGS.theme,
    showHindi: map.has('showHindi') ? map.get('showHindi') === 'true' : DEFAULT_SETTINGS.showHindi,
    dailyTarget: DAILY_TARGET_OPTIONS.includes(target as (typeof DAILY_TARGET_OPTIONS)[number])
      ? target
      : DEFAULT_SETTINGS.dailyTarget,
    ttsRate: TTS_RATE_OPTIONS.some((option) => Math.abs(option.value - rate) < 0.001)
      ? rate
      : DEFAULT_SETTINGS.ttsRate,
    aiEnabled: map.has('aiEnabled') ? map.get('aiEnabled') === 'true' : DEFAULT_SETTINGS.aiEnabled,
    aiBackendUrl: map.get('aiBackendUrl') ?? DEFAULT_SETTINGS.aiBackendUrl,
  };
}

export async function saveSettings(settings: Partial<AppSettings>): Promise<void> {
  const db = await getDatabase();
  const entries: Array<[string, string]> = [];
  if (settings.theme !== undefined) entries.push(['theme', settings.theme]);
  if (settings.showHindi !== undefined) entries.push(['showHindi', String(settings.showHindi)]);
  if (settings.dailyTarget !== undefined) entries.push(['dailyTarget', String(settings.dailyTarget)]);
  if (settings.ttsRate !== undefined) entries.push(['ttsRate', String(settings.ttsRate)]);
  if (settings.aiEnabled !== undefined) entries.push(['aiEnabled', String(settings.aiEnabled)]);
  if (settings.aiBackendUrl !== undefined) entries.push(['aiBackendUrl', settings.aiBackendUrl.trim()]);

  if (entries.length === 0) return;
  await db.withTransactionAsync(async () => {
    for (const [key, value] of entries) {
      await db.runAsync(
        `INSERT INTO app_settings (key, value) VALUES (?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
        key,
        value,
      );
    }
  });
}

export async function listCollections(): Promise<Collection[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ id: number; name: string; created_at: string; word_count: number }>(
    `SELECT c.id, c.name, c.created_at, COUNT(cw.word_id) AS word_count
     FROM collections c
     LEFT JOIN collection_words cw ON cw.collection_id = c.id
     GROUP BY c.id ORDER BY c.created_at DESC`,
  );
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    wordCount: row.word_count,
    createdAt: row.created_at,
  }));
}

export async function createCollection(name: string): Promise<number> {
  const trimmed = name.trim();
  if (!trimmed) throw new Error('Enter a collection name.');
  const db = await getDatabase();
  const existing = await db.getFirstAsync<{ id: number }>(
    'SELECT id FROM collections WHERE LOWER(name) = LOWER(?)',
    trimmed,
  );
  if (existing) throw new Error('A collection with this name already exists.');
  const result = await db.runAsync(
    'INSERT INTO collections (name, created_at) VALUES (?, ?)',
    trimmed,
    new Date().toISOString(),
  );
  return result.lastInsertRowId;
}

export async function deleteCollection(id: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM collections WHERE id = ?', id);
}

export async function addWordToCollection(collectionId: number, wordId: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    'INSERT OR IGNORE INTO collection_words (collection_id, word_id, added_at) VALUES (?, ?, ?)',
    collectionId,
    wordId,
    new Date().toISOString(),
  );
}

export async function removeWordFromCollection(collectionId: number, wordId: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    'DELETE FROM collection_words WHERE collection_id = ? AND word_id = ?',
    collectionId,
    wordId,
  );
}

export async function getCollectionWordIds(collectionId: number): Promise<number[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ word_id: number }>(
    'SELECT word_id FROM collection_words WHERE collection_id = ?',
    collectionId,
  );
  return rows.map((row) => row.word_id);
}

export async function getCollectionsForWord(wordId: number): Promise<Collection[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ id: number; name: string; created_at: string; word_count: number }>(
    `SELECT c.id, c.name, c.created_at, COUNT(cw2.word_id) AS word_count
     FROM collections c
     JOIN collection_words cw ON cw.collection_id = c.id AND cw.word_id = ?
     LEFT JOIN collection_words cw2 ON cw2.collection_id = c.id
     GROUP BY c.id ORDER BY c.created_at DESC`,
    wordId,
  );
  return rows.map((row) => ({ id: row.id, name: row.name, wordCount: row.word_count, createdAt: row.created_at }));
}

export async function getCompletedGrammarLessons(): Promise<Record<string, { score: number | null; completedAt: string }>> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ lesson_id: string; score: number | null; completed_at: string }>(
    'SELECT * FROM grammar_progress',
  );
  return Object.fromEntries(
    rows.map((row) => [row.lesson_id, { score: row.score, completedAt: row.completed_at }]),
  );
}

export async function saveGrammarProgress(lessonId: string, score: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `INSERT INTO grammar_progress (lesson_id, score, completed_at) VALUES (?, ?, ?)
     ON CONFLICT(lesson_id) DO UPDATE SET score = MAX(score, excluded.score), completed_at = excluded.completed_at`,
    lessonId,
    score,
    new Date().toISOString(),
  );
}

export async function getCompletedScenarioIds(): Promise<Set<string>> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ scenario_id: string }>('SELECT scenario_id FROM scenario_progress');
  return new Set(rows.map((row) => row.scenario_id));
}

export async function markScenarioComplete(scenarioId: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `INSERT INTO scenario_progress (scenario_id, completed_at) VALUES (?, ?)
     ON CONFLICT(scenario_id) DO UPDATE SET completed_at = excluded.completed_at`,
    scenarioId,
    new Date().toISOString(),
  );
}

export async function getAiCache(key: string): Promise<string | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ content: string; expires_at: string }>(
    'SELECT content, expires_at FROM ai_cache WHERE cache_key = ?',
    key,
  );
  if (!row) return null;
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    await db.runAsync('DELETE FROM ai_cache WHERE cache_key = ?', key);
    return null;
  }
  return row.content;
}

export async function setAiCache(key: string, content: string, ttlDays = 30): Promise<void> {
  const db = await getDatabase();
  const now = new Date();
  const expires = new Date(now.getTime() + ttlDays * 86_400_000);
  await db.runAsync(
    `INSERT INTO ai_cache (cache_key, content, created_at, expires_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(cache_key) DO UPDATE SET content = excluded.content,
       created_at = excluded.created_at, expires_at = excluded.expires_at`,
    key,
    content,
    now.toISOString(),
    expires.toISOString(),
  );
}

export async function clearAiCache(): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM ai_cache');
}

export async function recordImportBatch(
  fileName: string,
  imported: number,
  duplicates: number,
  invalid: number,
): Promise<number> {
  const db = await getDatabase();
  const result = await db.runAsync(
    `INSERT INTO import_batches (file_name, imported_count, duplicate_count, invalid_count, created_at)
     VALUES (?, ?, ?, ?, ?)`,
    fileName,
    imported,
    duplicates,
    invalid,
    new Date().toISOString(),
  );
  return result.lastInsertRowId;
}
