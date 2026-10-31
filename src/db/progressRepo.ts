import type { SQLiteDatabase } from 'expo-sqlite';
import type {
  DashboardStats,
  EventOutcome,
  PracticeMode,
  ProgressOverview,
  SentenceSubmission,
  WordSummary,
} from '../types';
import { getDatabase } from './database';
import { toLocalDayKey, lastNDays, weekdayShort } from '../lib/dates';
import { buildWeekSeries, calculateStreak } from '../lib/streak';
import { clamp } from '../lib/utils';
import { nextStateForSchedule, scheduleReview } from '../lib/srs';
import { mapWordSummary, WORD_SELECT, type WordRow } from './mappers';

interface ProgressRow {
  word_id: number;
  state: string;
  ease: number;
  interval_days: number;
  due_at: string | null;
  review_count: number;
  correct_count: number;
  incorrect_count: number;
  consecutive_correct: number;
  srs_reps: number;
  lapses: number;
  mastery_score: number;
  last_reviewed_at: string | null;
  updated_at: string;
}

export async function addWordToProgressDefaults(
  db: SQLiteDatabase,
  wordId: number,
  now: string,
): Promise<void> {
  await db.runAsync(
    `INSERT OR IGNORE INTO word_progress
      (word_id, state, ease, interval_days, due_at, review_count, correct_count,
       incorrect_count, consecutive_correct, srs_reps, lapses, mastery_score,
       last_reviewed_at, updated_at)
     VALUES (?, 'new', 2.5, 0, NULL, 0, 0, 0, 0, 0, 0, 0, NULL, ?)`,
    wordId,
    now,
  );
}

async function insertEvent(
  db: SQLiteDatabase,
  wordId: number | null,
  mode: PracticeMode,
  outcome: EventOutcome,
  score: number | null,
  details: Record<string, unknown> | null,
  now: Date,
): Promise<void> {
  await db.runAsync(
    `INSERT INTO learning_events (word_id, mode, outcome, score, day, details, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    wordId,
    mode,
    outcome,
    score,
    toLocalDayKey(now),
    details ? JSON.stringify(details) : null,
    now.toISOString(),
  );
}

async function getProgressForUpdate(db: SQLiteDatabase, wordId: number): Promise<ProgressRow> {
  const row = await db.getFirstAsync<ProgressRow>('SELECT * FROM word_progress WHERE word_id = ?', wordId);
  if (row) return row;
  await addWordToProgressDefaults(db, wordId, new Date().toISOString());
  const created = await db.getFirstAsync<ProgressRow>('SELECT * FROM word_progress WHERE word_id = ?', wordId);
  if (!created) throw new Error('Could not create learning progress for this word.');
  return created;
}

const MASTERY_DELTA: Record<string, { correct: number; incorrect: number }> = {
  quiz: { correct: 5, incorrect: -7 },
  fill_blank: { correct: 4, incorrect: -6 },
  translate_hi_en: { correct: 4, incorrect: -4 },
  speak: { correct: 4, incorrect: -3 },
  write_sentence: { correct: 5, incorrect: -4 },
  translate_en_hi: { correct: 3, incorrect: -3 },
};

export interface PracticeResultInput {
  wordId: number;
  mode: PracticeMode;
  outcome: EventOutcome;
  score?: number;
  details?: Record<string, unknown>;
}

/**
 * Records an assessed activity. Viewing a word does not call this function,
 * so it can never mark a word as mastered by itself.
 */
export async function recordPracticeResult(input: PracticeResultInput): Promise<WordSummary> {
  const db = await getDatabase();
  const now = new Date();
  const nowIso = now.toISOString();
  const progress = await getProgressForUpdate(db, input.wordId);
  const outcome: EventOutcome =
    input.outcome === 'partial' || input.outcome === 'correct' || input.outcome === 'incorrect'
      ? input.outcome
      : 'completed';

  const isCorrect = outcome === 'correct';
  const isIncorrect = outcome === 'incorrect';
  const base = MASTERY_DELTA[input.mode] ?? { correct: 3, incorrect: -3 };
  let delta = isCorrect ? base.correct : isIncorrect ? base.incorrect : 0;

  if (input.mode === 'write_sentence' && input.score !== undefined) {
    const score = input.score;
    delta = score >= 85 ? 7 : score >= 70 ? 4 : score >= 55 ? 1 : score >= 40 ? -2 : -5;
  }
  if (isIncorrect) {
    delta = Math.min(delta, -3);
  }

  const mastery = clamp(progress.mastery_score + delta, 0, 100);
  const consecutive = isCorrect ? progress.consecutive_correct + 1 : 0;
  const nextState = nextStateForSchedule(progress.state, mastery, consecutive);
  const reviewGapDays = mastery >= 70 ? 7 : mastery >= 45 ? 3 : 1;
  const dueAt = isIncorrect
    ? new Date(now.getTime() + 10 * 60_000).toISOString()
    : outcome === 'partial'
      ? new Date(now.getTime() + 6 * 60 * 60_000).toISOString()
      : new Date(now.getTime() + reviewGapDays * 86_400_000).toISOString();

  await db.runAsync(
    `UPDATE word_progress SET
      state = ?, due_at = ?, review_count = review_count + 1,
      correct_count = correct_count + ?, incorrect_count = incorrect_count + ?,
      consecutive_correct = ?, mastery_score = ?, last_reviewed_at = ?, updated_at = ?
     WHERE word_id = ?`,
    nextState,
    dueAt,
    isCorrect ? 1 : 0,
    isIncorrect ? 1 : 0,
    consecutive,
    mastery,
    nowIso,
    nowIso,
    input.wordId,
  );

  await insertEvent(
    db,
    input.wordId,
    input.mode,
    outcome,
    input.score ?? (isCorrect ? 100 : isIncorrect ? 0 : null),
    input.details ?? null,
    now,
  );

  const row = await db.getFirstAsync<WordRow>(
    `SELECT ${WORD_SELECT} FROM vocabulary v
     LEFT JOIN word_progress p ON p.word_id = v.id WHERE v.id = ?`,
    input.wordId,
  );
  if (!row) throw new Error('Word not found after recording progress.');
  return mapWordSummary(row);
}

/**
 * Mode A: mark a word as studied and schedule the first revision.
 * No mastery points are awarded for simply viewing it.
 */
export async function markWordStudied(wordId: number): Promise<void> {
  const db = await getDatabase();
  const now = new Date();
  const nowIso = now.toISOString();
  const progress = await getProgressForUpdate(db, wordId);
  const dueAt =
    progress.review_count === 0
      ? new Date(now.getTime() + 86_400_000).toISOString()
      : progress.due_at;
  const state = progress.state === 'new' ? 'learning' : progress.state;

  await db.runAsync(
    `UPDATE word_progress SET
      state = ?, due_at = COALESCE(?, due_at), review_count = review_count + 1,
      updated_at = ?
     WHERE word_id = ?`,
    state,
    dueAt,
    nowIso,
    wordId,
  );
  await insertEvent(db, wordId, 'learn', 'completed', null, null, now);
}

export async function reviewWordSrs(wordId: number, quality: number): Promise<void> {
  const db = await getDatabase();
  const now = new Date();
  const nowIso = now.toISOString();
  const progress = await getProgressForUpdate(db, wordId);
  const scheduled = scheduleReview(
    {
      ease: progress.ease,
      intervalDays: progress.interval_days,
      srsReps: progress.srs_reps,
      lapses: progress.lapses,
      reviewCount: progress.review_count,
    },
    quality,
    now,
  );

  const correct = quality >= 3;
  const consecutive = correct ? progress.consecutive_correct + 1 : 0;
  const delta = quality >= 5 ? 7 : quality >= 4 ? 4 : quality >= 3 ? 1 : quality >= 2 ? -6 : -9;
  const mastery = clamp(progress.mastery_score + delta, 0, 100);
  const state = nextStateForSchedule(progress.state, mastery, consecutive);

  await db.runAsync(
    `UPDATE word_progress SET
      state = ?, ease = ?, interval_days = ?, due_at = ?, review_count = ?,
      correct_count = correct_count + ?, incorrect_count = incorrect_count + ?,
      consecutive_correct = ?, srs_reps = ?, lapses = ?, mastery_score = ?,
      last_reviewed_at = ?, updated_at = ?
     WHERE word_id = ?`,
    state,
    scheduled.ease,
    scheduled.intervalDays,
    scheduled.dueAt,
    scheduled.reviewCount,
    correct ? 1 : 0,
    correct ? 0 : 1,
    consecutive,
    scheduled.srsReps,
    scheduled.lapses,
    mastery,
    nowIso,
    nowIso,
    wordId,
  );

  await insertEvent(
    db,
    wordId,
    'revision',
    correct ? 'correct' : 'incorrect',
    quality * 20,
    { quality, intervalDays: scheduled.intervalDays },
    now,
  );
}

export async function recordContentActivity(
  mode: 'grammar' | 'scenario' | 'conversation',
  outcome: EventOutcome,
  score: number | null,
  details: Record<string, unknown> | null = null,
): Promise<void> {
  const db = await getDatabase();
  await insertEvent(db, null, mode, outcome, score, details, new Date());
}

export async function saveSentenceSubmission(
  submission: Omit<SentenceSubmission, 'id' | 'createdAt'>,
): Promise<number> {
  const db = await getDatabase();
  const result = await db.runAsync(
    `INSERT INTO sentence_submissions
      (word_id, mode, prompt, original, corrected, score, issues, source, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    submission.wordId,
    submission.mode,
    submission.prompt,
    submission.original,
    submission.corrected,
    submission.score,
    JSON.stringify(submission.issues),
    submission.source,
    new Date().toISOString(),
  );
  return result.lastInsertRowId;
}

export async function getDashboardStats(dailyTarget: number): Promise<DashboardStats> {
  const db = await getDatabase();
  const now = new Date();
  const today = toLocalDayKey(now);
  const days = lastNDays(7, now);

  const totals = await db.getFirstAsync<{
    total: number;
    learning: number;
    mastered: number;
  }>(
    `SELECT
      COUNT(*) AS total,
      SUM(CASE WHEN COALESCE(p.state, 'new') IN ('learning', 'review') THEN 1 ELSE 0 END) AS learning,
      SUM(CASE WHEN COALESCE(p.state, 'new') = 'mastered' THEN 1 ELSE 0 END) AS mastered
     FROM vocabulary v LEFT JOIN word_progress p ON p.word_id = v.id`,
  );

  const due = await db.getFirstAsync<{ count: number }>(
    `SELECT COUNT(*) AS count FROM word_progress
     WHERE due_at IS NOT NULL AND due_at <= ? AND state != 'new'`,
    now.toISOString(),
  );

  const studiedToday = await db.getFirstAsync<{ count: number }>(
    `SELECT COUNT(DISTINCT word_id) AS count FROM learning_events
     WHERE day = ? AND word_id IS NOT NULL AND mode != 'view'`,
    today,
  );

  const todayQuiz = await db.getFirstAsync<{ correct: number; total: number }>(
    `SELECT
      SUM(CASE WHEN outcome = 'correct' THEN 1 ELSE 0 END) AS correct,
      SUM(CASE WHEN outcome IN ('correct', 'incorrect', 'partial') THEN 1 ELSE 0 END) AS total
     FROM learning_events
     WHERE day = ? AND mode IN ('quiz', 'fill_blank')`,
    today,
  );

  const sentence = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) AS count FROM sentence_submissions',
  );

  const activeDays = await db.getAllAsync<{ day: string }>(
    "SELECT DISTINCT day FROM learning_events WHERE mode != 'view'",
  );

  const weekly = await db.getAllAsync<{ day: string; studied: number; correct: number; total: number }>(
    `SELECT day,
       COUNT(DISTINCT CASE WHEN word_id IS NOT NULL THEN word_id END) AS studied,
       SUM(CASE WHEN mode IN ('quiz', 'fill_blank') AND outcome = 'correct' THEN 1 ELSE 0 END) AS correct,
       SUM(CASE WHEN mode IN ('quiz', 'fill_blank') AND outcome IN ('correct', 'incorrect', 'partial') THEN 1 ELSE 0 END) AS total
     FROM learning_events
     WHERE day >= ?
     GROUP BY day ORDER BY day ASC`,
    days[0],
  );

  return {
    totalWords: totals?.total ?? 0,
    learningWords: totals?.learning ?? 0,
    masteredWords: totals?.mastered ?? 0,
    dueCount: due?.count ?? 0,
    studiedToday: studiedToday?.count ?? 0,
    streak: calculateStreak(activeDays.map((row) => row.day), today),
    quizCorrectToday: todayQuiz?.correct ?? 0,
    quizTotalToday: todayQuiz?.total ?? 0,
    sentenceCount: sentence?.count ?? 0,
    dailyTarget,
    week: buildWeekSeries(days, weekly, weekdayShort),
  };
}

const ISSUE_LABELS: Record<string, string> = {
  preposition: 'Prepositions',
  article: 'Articles',
  grammar: 'Verb forms and agreement',
  word_form: 'Word forms',
  tone: 'Professional tone',
  clarity: 'Clarity',
  word_choice: 'Word choice',
  punctuation: 'Punctuation',
  target_word: 'Using the target word',
  spelling: 'Spelling',
};

export async function getProgressOverview(): Promise<ProgressOverview> {
  const db = await getDatabase();
  const now = new Date();
  const today = toLocalDayKey(now);
  const days = lastNDays(7, now);

  const totals = await db.getFirstAsync<{
    total: number;
    studied: number;
    mastered: number;
    difficult: number;
    correct: number;
    incorrect: number;
  }>(
    `SELECT
      COUNT(v.id) AS total,
      SUM(CASE WHEN COALESCE(p.review_count, 0) > 0 THEN 1 ELSE 0 END) AS studied,
      SUM(CASE WHEN COALESCE(p.state, 'new') = 'mastered' THEN 1 ELSE 0 END) AS mastered,
      SUM(CASE WHEN COALESCE(p.review_count, 0) > 0 AND COALESCE(p.mastery_score, 0) < 50 THEN 1 ELSE 0 END) AS difficult,
      SUM(COALESCE(p.correct_count, 0)) AS correct,
      SUM(COALESCE(p.incorrect_count, 0)) AS incorrect
     FROM vocabulary v LEFT JOIN word_progress p ON p.word_id = v.id`,
  );

  const due = await db.getFirstAsync<{ count: number }>(
    `SELECT COUNT(*) AS count FROM word_progress
     WHERE due_at IS NOT NULL AND due_at <= ? AND state != 'new'`,
    now.toISOString(),
  );

  const sentence = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) AS count FROM sentence_submissions',
  );

  const studiedToday = await db.getFirstAsync<{ count: number }>(
    `SELECT COUNT(DISTINCT word_id) AS count FROM learning_events
     WHERE day = ? AND word_id IS NOT NULL AND mode != 'view'`,
    today,
  );

  const activeDays = await db.getAllAsync<{ day: string }>(
    "SELECT DISTINCT day FROM learning_events WHERE mode != 'view'",
  );

  const weekly = await db.getAllAsync<{ day: string; studied: number; correct: number; total: number }>(
    `SELECT day,
       COUNT(DISTINCT CASE WHEN word_id IS NOT NULL THEN word_id END) AS studied,
       SUM(CASE WHEN mode IN ('quiz', 'fill_blank') AND outcome = 'correct' THEN 1 ELSE 0 END) AS correct,
       SUM(CASE WHEN mode IN ('quiz', 'fill_blank') AND outcome IN ('correct', 'incorrect', 'partial') THEN 1 ELSE 0 END) AS total
     FROM learning_events
     WHERE day >= ?
     GROUP BY day ORDER BY day ASC`,
    days[0],
  );

  const submissions = await db.getAllAsync<{ issues: string; created_at: string }>(
    'SELECT issues, created_at FROM sentence_submissions ORDER BY created_at DESC LIMIT 120',
  );
  const issueMap = new Map<string, { tag: string; label: string; count: number; example: string }>();
  for (const submission of submissions) {
    try {
      const issues = JSON.parse(submission.issues);
      if (!Array.isArray(issues)) continue;
      for (const issue of issues) {
        if (!issue || typeof issue !== 'object' || typeof issue.tag !== 'string') continue;
        if (!ISSUE_LABELS[issue.tag]) continue;
        const existing = issueMap.get(issue.tag);
        if (existing) {
          existing.count += 1;
        } else {
          issueMap.set(issue.tag, {
            tag: issue.tag,
            label: ISSUE_LABELS[issue.tag],
            count: 1,
            example: typeof issue.detail === 'string' ? issue.detail : '',
          });
        }
      }
    } catch {
      // Ignore malformed historical data rather than breaking the progress screen.
    }
  }

  const difficultRows = await db.getAllAsync<WordRow>(
    `SELECT ${WORD_SELECT} FROM vocabulary v
     JOIN word_progress p ON p.word_id = v.id
     WHERE p.review_count > 0 AND p.mastery_score < 50
     ORDER BY p.mastery_score ASC, p.incorrect_count DESC LIMIT 6`,
  );

  const recent = await db.getAllAsync<{
    id: number;
    mode: PracticeMode;
    outcome: EventOutcome;
    word: string | null;
    created_at: string;
  }>(
    `SELECT e.id, e.mode, e.outcome, v.word AS word, e.created_at
     FROM learning_events e
     LEFT JOIN vocabulary v ON v.id = e.word_id
     ORDER BY e.created_at DESC LIMIT 12`,
  );

  return {
    totalWords: totals?.total ?? 0,
    studiedWords: totals?.studied ?? 0,
    masteredWords: totals?.mastered ?? 0,
    difficultWords: totals?.difficult ?? 0,
    dueCount: due?.count ?? 0,
    totalCorrect: totals?.correct ?? 0,
    totalIncorrect: totals?.incorrect ?? 0,
    sentencesWritten: sentence?.count ?? 0,
    wordsStudiedToday: studiedToday?.count ?? 0,
    streak: calculateStreak(activeDays.map((row) => row.day), today),
    week: buildWeekSeries(days, weekly, weekdayShort),
    issueCounts: Array.from(issueMap.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 5),
    difficult: difficultRows.map(mapWordSummary),
    recentEvents: recent.map((row) => ({
      id: row.id,
      mode: row.mode,
      outcome: row.outcome,
      word: row.word,
      createdAt: row.created_at,
    })),
  };
}

export async function getEventsForExport(): Promise<Array<Record<string, unknown>>> {
  const db = await getDatabase();
  return db.getAllAsync<Record<string, unknown>>(
    'SELECT * FROM learning_events ORDER BY created_at ASC',
  );
}

export async function getSentenceSubmissionsForExport(): Promise<Array<Record<string, unknown>>> {
  const db = await getDatabase();
  return db.getAllAsync<Record<string, unknown>>(
    'SELECT * FROM sentence_submissions ORDER BY created_at ASC',
  );
}

export async function resetLearningProgress(): Promise<void> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM learning_events');
    await db.runAsync('DELETE FROM sentence_submissions');
    await db.runAsync('DELETE FROM grammar_progress');
    await db.runAsync('DELETE FROM scenario_progress');
    await db.runAsync(
      `UPDATE word_progress SET
        state = 'new', ease = 2.5, interval_days = 0, due_at = NULL,
        review_count = 0, correct_count = 0, incorrect_count = 0,
        consecutive_correct = 0, srs_reps = 0, lapses = 0, mastery_score = 0,
        last_reviewed_at = NULL, updated_at = ?`,
      now,
    );
  });
}
