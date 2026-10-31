import type { SQLiteDatabase } from 'expo-sqlite';
import type {
  ContentSource,
  ExampleInput,
  VocabularyInput,
  VocabularyWord,
  WordSummary,
} from '../types';
import { normalizeWord } from '../lib/normalize';
import { getDatabase } from './database';
import { mapExample, mapWordSummary, WORD_SELECT, type ExampleRow, type WordRow } from './mappers';
import { addWordToProgressDefaults } from './progressRepo';

export class DuplicateWordError extends Error {
  existingWord: string;
  constructor(existingWord: string) {
    super(`“${existingWord}” is already in your vocabulary.`);
    this.name = 'DuplicateWordError';
    this.existingWord = existingWord;
  }
}

export type WordStatusFilter =
  | 'all'
  | 'new'
  | 'learning'
  | 'review'
  | 'mastered'
  | 'difficult'
  | 'favorites'
  | 'due';

export interface WordFilters {
  query?: string;
  category?: string;
  status?: WordStatusFilter;
  source?: ContentSource;
  limit?: number;
  ids?: number[];
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (match) => `\\${match}`);
}

function buildWordWhere(filters: WordFilters): { where: string; params: Array<string | number> } {
  const conditions: string[] = [];
  const params: Array<string | number> = [];

  if (filters.query && filters.query.trim()) {
    const query = `%${escapeLike(filters.query.trim())}%`;
    conditions.push("(v.word LIKE ? ESCAPE '\\' OR v.hindi_meaning LIKE ? ESCAPE '\\')");
    params.push(query, query);
  }
  if (filters.category && filters.category !== 'all') {
    conditions.push('v.category = ?');
    params.push(filters.category);
  }
  if (filters.source) {
    conditions.push('v.content_source = ?');
    params.push(filters.source);
  }
  if (filters.status && filters.status !== 'all') {
    switch (filters.status) {
      case 'new':
        conditions.push('COALESCE(p.review_count, 0) = 0');
        break;
      case 'learning':
        conditions.push("COALESCE(p.state, 'new') = 'learning'");
        break;
      case 'review':
        conditions.push("COALESCE(p.state, 'new') = 'review'");
        break;
      case 'mastered':
        conditions.push("COALESCE(p.state, 'new') = 'mastered'");
        break;
      case 'difficult':
        conditions.push('COALESCE(p.incorrect_count, 0) > 0 AND COALESCE(p.mastery_score, 0) < 45');
        break;
      case 'favorites':
        conditions.push('v.is_favorite = 1');
        break;
      case 'due':
        conditions.push("p.due_at IS NOT NULL AND p.due_at <= ? AND COALESCE(p.state, 'new') != 'new'");
        params.push(new Date().toISOString());
        break;
    }
  }
  if (filters.ids) {
    if (filters.ids.length > 0) {
      conditions.push(`v.id IN (${filters.ids.map(() => '?').join(', ')})`);
      params.push(...filters.ids);
    } else {
      conditions.push('1 = 0');
    }
  }

  return { where: conditions.length ? `WHERE ${conditions.join(' AND ')}` : '', params };
}

export async function listWords(filters: WordFilters = {}): Promise<WordSummary[]> {
  const db = await getDatabase();
  const { where, params } = buildWordWhere(filters);
  const limit = Math.min(Math.max(filters.limit ?? 300, 1), 4000);
  const rows = await db.getAllAsync<WordRow>(
    `SELECT ${WORD_SELECT}
     FROM vocabulary v
     LEFT JOIN word_progress p ON p.word_id = v.id
     ${where}
     ORDER BY v.is_favorite DESC, v.word COLLATE NOCASE ASC
     LIMIT ?`,
    [...params, limit],
  );
  return rows.map(mapWordSummary);
}

export async function countWords(filters: WordFilters = {}): Promise<number> {
  const db = await getDatabase();
  const { where, params } = buildWordWhere(filters);
  const row = await db.getFirstAsync<{ count: number }>(
    `SELECT COUNT(*) AS count
     FROM vocabulary v
     LEFT JOIN word_progress p ON p.word_id = v.id
     ${where}`,
    params,
  );
  return row?.count ?? 0;
}

export async function getWord(id: number): Promise<VocabularyWord | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<WordRow>(
    `SELECT ${WORD_SELECT}
     FROM vocabulary v
     LEFT JOIN word_progress p ON p.word_id = v.id
     WHERE v.id = ?`,
    id,
  );
  if (!row) return null;
  const exampleRows = await db.getAllAsync<ExampleRow>(
    `SELECT * FROM examples
     WHERE word_id = ?
     ORDER BY CASE context
       WHEN 'daily' THEN 1 WHEN 'qa' THEN 2 WHEN 'email' THEN 3 WHEN 'meeting' THEN 4 ELSE 5 END, id`,
    id,
  );
  return { ...mapWordSummary(row), examples: exampleRows.map(mapExample) };
}

export async function getWordsByIds(ids: number[]): Promise<VocabularyWord[]> {
  if (ids.length === 0) return [];
  const db = await getDatabase();
  const placeholders = ids.map(() => '?').join(', ');
  const rows = await db.getAllAsync<WordRow>(
    `SELECT ${WORD_SELECT}
     FROM vocabulary v
     LEFT JOIN word_progress p ON p.word_id = v.id
     WHERE v.id IN (${placeholders})`,
    ids,
  );
  const exampleRows = await db.getAllAsync<ExampleRow>(
    `SELECT * FROM examples WHERE word_id IN (${placeholders}) ORDER BY id`,
    ids,
  );
  const byId = new Map<number, VocabularyWord>();
  const examplesByWord = new Map<number, ExampleRow[]>();
  for (const example of exampleRows) {
    const list = examplesByWord.get(example.word_id) ?? [];
    list.push(example);
    examplesByWord.set(example.word_id, list);
  }
  for (const row of rows) {
    const word = mapWordSummary(row);
    byId.set(word.id, {
      ...word,
      examples: (examplesByWord.get(word.id) ?? []).map(mapExample),
    });
  }
  return ids.map((id) => byId.get(id)).filter((word): word is VocabularyWord => Boolean(word));
}

export async function createWord(
  input: VocabularyInput,
  source: ContentSource = 'user',
): Promise<number> {
  const db = await getDatabase();
  const normalized = normalizeWord(input.word);
  if (!input.word.trim()) throw new Error('Enter an English word.');
  if (!normalized) throw new Error('The word needs at least one English letter or number.');

  const existing = await db.getFirstAsync<{ word: string }>(
    'SELECT word FROM vocabulary WHERE normalized_word = ?',
    normalized,
  );
  if (existing) throw new DuplicateWordError(existing.word);

  const now = new Date().toISOString();
  const result = await db.runAsync(
    `INSERT INTO vocabulary
      (word, normalized_word, hindi_meaning, definition, part_of_speech, category,
       formality_note, collocations, common_mistakes, content_source, is_favorite, notes,
       created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`,
    input.word.trim(),
    normalized,
    input.hindiMeaning.trim() || null,
    input.definition.trim() || null,
    input.partOfSpeech.trim() || null,
    input.category.trim() || 'general',
    input.formalityNote.trim() || null,
    JSON.stringify(input.collocations.filter(Boolean)),
    JSON.stringify(input.commonMistakes.filter(Boolean)),
    source,
    input.notes.trim() || null,
    now,
    now,
  );
  await addWordToProgressDefaults(db, result.lastInsertRowId, now);
  return result.lastInsertRowId;
}

export async function updateWord(id: number, input: VocabularyInput): Promise<void> {
  const db = await getDatabase();
  const normalized = normalizeWord(input.word);
  if (!normalized) throw new Error('The word needs at least one English letter or number.');
  const duplicate = await db.getFirstAsync<{ id: number; word: string }>(
    'SELECT id, word FROM vocabulary WHERE normalized_word = ? AND id != ?',
    normalized,
    id,
  );
  if (duplicate) throw new DuplicateWordError(duplicate.word);

  const now = new Date().toISOString();
  await db.runAsync(
    `UPDATE vocabulary SET
      word = ?, normalized_word = ?, hindi_meaning = ?, definition = ?,
      part_of_speech = ?, category = ?, formality_note = ?, collocations = ?,
      common_mistakes = ?, notes = ?, updated_at = ?
     WHERE id = ?`,
    input.word.trim(),
    normalized,
    input.hindiMeaning.trim() || null,
    input.definition.trim() || null,
    input.partOfSpeech.trim() || null,
    input.category.trim() || 'general',
    input.formalityNote.trim() || null,
    JSON.stringify(input.collocations.filter(Boolean)),
    JSON.stringify(input.commonMistakes.filter(Boolean)),
    input.notes.trim() || null,
    now,
    id,
  );
}

export async function deleteWord(id: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM vocabulary WHERE id = ?', id);
}

export async function toggleFavorite(id: number, favorite: boolean): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    'UPDATE vocabulary SET is_favorite = ?, updated_at = ? WHERE id = ?',
    favorite ? 1 : 0,
    new Date().toISOString(),
    id,
  );
}

export async function addExample(wordId: number, input: ExampleInput, source: ContentSource = 'user'): Promise<number> {
  const db = await getDatabase();
  const result = await db.runAsync(
    `INSERT OR IGNORE INTO examples (word_id, context, english, hindi, source, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    wordId,
    input.context,
    input.english.trim(),
    input.hindi.trim() || null,
    source,
    new Date().toISOString(),
  );
  if (result.changes === 0) {
    throw new Error('This English example already exists for this word.');
  }
  return result.lastInsertRowId;
}

export async function updateExample(id: number, input: ExampleInput): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    'UPDATE examples SET context = ?, english = ?, hindi = ? WHERE id = ?',
    input.context,
    input.english.trim(),
    input.hindi.trim() || null,
    id,
  );
}

export async function deleteExample(id: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM examples WHERE id = ?', id);
}

export async function listCategories(): Promise<Array<{ category: string; count: number }>> {
  const db = await getDatabase();
  return db.getAllAsync<{ category: string; count: number }>(
    `SELECT category, COUNT(*) AS count
     FROM vocabulary GROUP BY category ORDER BY category`,
  );
}

export async function getRandomWordsWithExamples(limit = 24): Promise<VocabularyWord[]> {
  const db = await getDatabase();
  const ids = await db.getAllAsync<{ id: number }>(
    `SELECT DISTINCT v.id FROM vocabulary v
     JOIN examples e ON e.word_id = v.id
     ORDER BY RANDOM() LIMIT ?`,
    limit,
  );
  return getWordsByIds(ids.map((row) => row.id));
}

export async function getRandomQuizWords(limit = 80, requireExamples = false): Promise<VocabularyWord[]> {
  const db = await getDatabase();
  const exampleClause = requireExamples
    ? 'AND EXISTS (SELECT 1 FROM examples e WHERE e.word_id = v.id)'
    : '';
  const ids = await db.getAllAsync<{ id: number }>(
    `SELECT v.id FROM vocabulary v
     WHERE v.hindi_meaning IS NOT NULL AND TRIM(v.hindi_meaning) != ''
     ${exampleClause}
     ORDER BY RANDOM() LIMIT ?`,
    limit,
  );
  return getWordsByIds(ids.map((row) => row.id));
}

export async function getPlanWordIds(
  kind: 'new' | 'due' | 'difficult',
  limit: number,
): Promise<number[]> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  let rows: Array<{ id: number }> = [];
  if (kind === 'new') {
    rows = await db.getAllAsync<{ id: number }>(
      `SELECT v.id FROM vocabulary v
       LEFT JOIN word_progress p ON p.word_id = v.id
       WHERE COALESCE(p.review_count, 0) = 0
       ORDER BY v.is_favorite DESC, RANDOM()
       LIMIT ?`,
      limit,
    );
  } else if (kind === 'due') {
    rows = await db.getAllAsync<{ id: number }>(
      `SELECT v.id FROM vocabulary v
       JOIN word_progress p ON p.word_id = v.id
       WHERE p.due_at IS NOT NULL AND p.due_at <= ?
       ORDER BY p.due_at ASC, p.mastery_score ASC
       LIMIT ?`,
      now,
      limit,
    );
  } else {
    rows = await db.getAllAsync<{ id: number }>(
      `SELECT v.id FROM vocabulary v
       JOIN word_progress p ON p.word_id = v.id
       WHERE p.review_count > 0 AND p.mastery_score < 50
       ORDER BY p.mastery_score ASC, p.incorrect_count DESC
       LIMIT ?`,
      limit,
    );
  }
  return rows.map((row) => row.id);
}

export async function getDueCount(): Promise<number> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ count: number }>(
    `SELECT COUNT(*) AS count FROM word_progress
     WHERE due_at IS NOT NULL AND due_at <= ? AND state != 'new'`,
    new Date().toISOString(),
  );
  return row?.count ?? 0;
}

export async function getAllWordsForExport(): Promise<VocabularyWord[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<WordRow>(
    `SELECT ${WORD_SELECT}
     FROM vocabulary v
     LEFT JOIN word_progress p ON p.word_id = v.id
     ORDER BY v.word COLLATE NOCASE ASC`,
  );
  const examples = await db.getAllAsync<ExampleRow>('SELECT * FROM examples ORDER BY id');
  const byWord = new Map<number, ExampleRow[]>();
  for (const example of examples) {
    const list = byWord.get(example.word_id) ?? [];
    list.push(example);
    byWord.set(example.word_id, list);
  }
  return rows.map((row) => {
    const word = mapWordSummary(row);
    return { ...word, examples: (byWord.get(word.id) ?? []).map(mapExample) };
  });
}

export async function wordExists(word: string): Promise<boolean> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ id: number }>(
    'SELECT id FROM vocabulary WHERE normalized_word = ?',
    normalizeWord(word),
  );
  return Boolean(row);
}

export async function getExampleCountForWord(wordId: number): Promise<number> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) AS count FROM examples WHERE word_id = ?',
    wordId,
  );
  return row?.count ?? 0;
}

export function emptyVocabularyInput(partial: Partial<VocabularyInput> = {}): VocabularyInput {
  return {
    word: '',
    hindiMeaning: '',
    definition: '',
    partOfSpeech: '',
    category: 'general',
    formalityNote: '',
    collocations: [],
    commonMistakes: [],
    notes: '',
    ...partial,
  };
}
