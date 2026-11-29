import type { SQLiteDatabase } from 'expo-sqlite';
import { STARTER_WORDS } from '../content/starterWords';
import { normalizeWord } from '../lib/normalize';

const SEED_VERSION = 3;

/**
 * Adds the authored starter packs exactly once per version. Existing words are
 * skipped, so upgrading from version 1 only inserts the newly added words.
 * All progress values start at zero; nothing is marked as learned or mastered
 * without the learner's real activity.
 */
export async function seedStarterPack(db: SQLiteDatabase): Promise<void> {
  const existing = await db.getFirstAsync<{ value: string }>(
    "SELECT value FROM app_settings WHERE key = 'seed_version'",
  );
  if (existing && Number(existing.value) >= SEED_VERSION) return;

  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    for (const seed of STARTER_WORDS) {
      const normalized = normalizeWord(seed.word);
      const existingWord = await db.getFirstAsync<{ id: number }>(
        'SELECT id FROM vocabulary WHERE normalized_word = ?',
        normalized,
      );

      let wordId = existingWord?.id;
      if (!wordId) {
        const result = await db.runAsync(
          `INSERT INTO vocabulary
            (word, normalized_word, hindi_meaning, definition, part_of_speech, category,
             formality_note, collocations, common_mistakes, content_source, is_favorite,
             notes, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'curated', 0, NULL, ?, ?)`,
          seed.word,
          normalized,
          seed.hindiMeaning,
          seed.definition,
          seed.partOfSpeech,
          seed.category,
          seed.formalityNote,
          JSON.stringify(seed.collocations),
          JSON.stringify(seed.commonMistakes),
          now,
          now,
        );
        wordId = result.lastInsertRowId;
      }

      await db.runAsync(
        `INSERT OR IGNORE INTO word_progress
          (word_id, state, ease, interval_days, due_at, review_count, correct_count,
           incorrect_count, consecutive_correct, srs_reps, lapses, mastery_score,
           last_reviewed_at, updated_at)
         VALUES (?, 'new', 2.5, 0, NULL, 0, 0, 0, 0, 0, 0, 0, NULL, ?)`,
        wordId,
        now,
      );

      for (const example of seed.examples) {
        await db.runAsync(
          `INSERT OR IGNORE INTO examples
            (word_id, context, english, hindi, source, created_at)
           VALUES (?, ?, ?, ?, 'curated', ?)`,
          wordId,
          example.context,
          example.english,
          example.hindi,
          now,
        );
      }
    }

    await db.runAsync(
      `INSERT INTO app_settings (key, value) VALUES ('seed_version', ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      String(SEED_VERSION),
    );
  });
}
