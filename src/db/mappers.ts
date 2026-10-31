import type {
  ContentSource,
  Example,
  ExampleContext,
  LearningState,
  WordProgress,
  WordSummary,
} from '../types';
import { safeJsonArray } from '../lib/utils';

export interface WordRow {
  id: number;
  word: string;
  normalized_word: string;
  hindi_meaning: string | null;
  definition: string | null;
  part_of_speech: string | null;
  category: string;
  formality_note: string | null;
  collocations: string;
  common_mistakes: string;
  content_source: string;
  is_favorite: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
  p_word_id: number | null;
  p_state: string | null;
  p_ease: number | null;
  p_interval_days: number | null;
  p_due_at: string | null;
  p_review_count: number | null;
  p_correct_count: number | null;
  p_incorrect_count: number | null;
  p_consecutive_correct: number | null;
  p_srs_reps: number | null;
  p_lapses: number | null;
  p_mastery_score: number | null;
  p_last_reviewed_at: string | null;
  p_updated_at: string | null;
}

export interface ExampleRow {
  id: number;
  word_id: number;
  context: string;
  english: string;
  hindi: string | null;
  source: string;
  created_at: string;
}

export function mapWordProgress(row: WordRow): WordProgress {
  return {
    wordId: row.p_word_id ?? row.id,
    state: (row.p_state as LearningState) ?? 'new',
    ease: row.p_ease ?? 2.5,
    intervalDays: row.p_interval_days ?? 0,
    dueAt: row.p_due_at,
    reviewCount: row.p_review_count ?? 0,
    correctCount: row.p_correct_count ?? 0,
    incorrectCount: row.p_incorrect_count ?? 0,
    consecutiveCorrect: row.p_consecutive_correct ?? 0,
    srsReps: row.p_srs_reps ?? 0,
    lapses: row.p_lapses ?? 0,
    masteryScore: row.p_mastery_score ?? 0,
    lastReviewedAt: row.p_last_reviewed_at,
    updatedAt: row.p_updated_at ?? row.updated_at,
  };
}

export function mapWordSummary(row: WordRow): WordSummary {
  return {
    id: row.id,
    word: row.word,
    normalizedWord: row.normalized_word,
    hindiMeaning: row.hindi_meaning,
    definition: row.definition,
    partOfSpeech: row.part_of_speech,
    category: row.category,
    formalityNote: row.formality_note,
    collocations: safeJsonArray(row.collocations),
    commonMistakes: safeJsonArray(row.common_mistakes),
    contentSource: row.content_source as ContentSource,
    isFavorite: row.is_favorite === 1,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    progress: mapWordProgress(row),
  };
}

export function mapExample(row: ExampleRow): Example {
  return {
    id: row.id,
    wordId: row.word_id,
    context: row.context as ExampleContext,
    english: row.english,
    hindi: row.hindi,
    source: row.source as ContentSource,
    createdAt: row.created_at,
  };
}

export const WORD_SELECT = `
  v.*,
  p.word_id AS p_word_id,
  p.state AS p_state,
  p.ease AS p_ease,
  p.interval_days AS p_interval_days,
  p.due_at AS p_due_at,
  p.review_count AS p_review_count,
  p.correct_count AS p_correct_count,
  p.incorrect_count AS p_incorrect_count,
  p.consecutive_correct AS p_consecutive_correct,
  p.srs_reps AS p_srs_reps,
  p.lapses AS p_lapses,
  p.mastery_score AS p_mastery_score,
  p.last_reviewed_at AS p_last_reviewed_at,
  p.updated_at AS p_updated_at
`;
