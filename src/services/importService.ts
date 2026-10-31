import type { ImportPreview, ImportResult, ImportRow } from '../types';
import { getDatabase } from '../db/database';
import { normalizeWord } from '../lib/normalize';
import { addWordToProgressDefaults } from '../db/progressRepo';
import { recordImportBatch } from '../db/contentRepo';

export interface ImportOptions {
  fileName: string;
  invalidCount?: number;
}

/**
 * Imports parsed rows in one transaction.
 * - Duplicate words are skipped (case/hyphen/space insensitive).
 * - A missing Hindi meaning is stored as NULL.
 * - An existing Hindi meaning is never overwritten.
 * - If an existing word has no meaning and the file supplies one, it is filled.
 */
export async function importVocabularyRows(
  rows: ImportRow[],
  options: ImportOptions,
): Promise<ImportResult> {
  const db = await getDatabase();
  const now = new Date();
  const nowIso = now.toISOString();

  const existingRows = await db.getAllAsync<{
    id: number;
    normalized_word: string;
    hindi_meaning: string | null;
    example_count: number;
  }>(
    `SELECT v.id, v.normalized_word, v.hindi_meaning,
       (SELECT COUNT(*) FROM examples e WHERE e.word_id = v.id) AS example_count
     FROM vocabulary v`,
  );
  const existing = new Map(existingRows.map((row) => [row.normalized_word, { ...row }]));

  let imported = 0;
  let duplicates = 0;
  let meaningsFilled = 0;
  let examplesAdded = 0;

  await db.withTransactionAsync(async () => {
    for (const row of rows) {
      const normalized = normalizeWord(row.word);
      if (!normalized) continue;
      const found = existing.get(normalized);

      if (found) {
        duplicates += 1;
        if (!found.hindi_meaning && row.hindiMeaning.trim()) {
          await db.runAsync(
            'UPDATE vocabulary SET hindi_meaning = ?, updated_at = ? WHERE id = ?',
            row.hindiMeaning.trim(),
            nowIso,
            found.id,
          );
          found.hindi_meaning = row.hindiMeaning.trim();
          meaningsFilled += 1;
        }
        if (found.example_count === 0 && row.exampleEnglish.trim()) {
          await db.runAsync(
            `INSERT OR IGNORE INTO examples (word_id, context, english, hindi, source, created_at)
             VALUES (?, ?, ?, ?, 'imported', ?)`,
            found.id,
            row.exampleContext,
            row.exampleEnglish.trim(),
            row.exampleHindi.trim() || null,
            nowIso,
          );
          found.example_count += 1;
          examplesAdded += 1;
        }
        continue;
      }

      const result = await db.runAsync(
        `INSERT INTO vocabulary
          (word, normalized_word, hindi_meaning, definition, part_of_speech, category,
           formality_note, collocations, common_mistakes, content_source, is_favorite,
           notes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?, 'imported', 0, NULL, ?, ?)`,
        row.word.trim(),
        normalized,
        row.hindiMeaning.trim() || null,
        row.definition.trim() || null,
        row.partOfSpeech.trim() || null,
        row.category || 'general',
        JSON.stringify(row.collocations),
        JSON.stringify(row.commonMistakes),
        nowIso,
        nowIso,
      );
      const wordId = result.lastInsertRowId;
      await addWordToProgressDefaults(db, wordId, nowIso);

      if (row.exampleEnglish.trim()) {
        await db.runAsync(
          `INSERT OR IGNORE INTO examples (word_id, context, english, hindi, source, created_at)
           VALUES (?, ?, ?, ?, 'imported', ?)`,
          wordId,
          row.exampleContext,
          row.exampleEnglish.trim(),
          row.exampleHindi.trim() || null,
          nowIso,
        );
        examplesAdded += 1;
      }

      existing.set(normalized, {
        id: wordId,
        normalized_word: normalized,
        hindi_meaning: row.hindiMeaning.trim() || null,
        example_count: row.exampleEnglish.trim() ? 1 : 0,
      });
      imported += 1;
    }
  });

  const invalid = options.invalidCount ?? 0;
  const batchId = await recordImportBatch(options.fileName, imported, duplicates, invalid);

  return {
    imported,
    duplicates,
    meaningsFilled,
    examplesAdded,
    invalid,
    totalRows: rows.length,
    batchId,
  };
}

export function summarizePreview(preview: ImportPreview): string {
  const missingMeanings = preview.rows.filter((row) => !row.hindiMeaning.trim()).length;
  const parts = [
    `${preview.rows.length} ready to import`,
    `${preview.duplicatesInFile} duplicate${preview.duplicatesInFile === 1 ? '' : 's'} in file`,
    `${preview.invalidRows.length} invalid row${preview.invalidRows.length === 1 ? '' : 's'}`,
  ];
  if (missingMeanings > 0) {
    parts.push(`${missingMeanings} without a Hindi meaning`);
  }
  return parts.join(' · ');
}
