import { describe, expect, it } from 'vitest';
import {
  buildFillBlankOnly,
  buildQuiz,
  calculateQuizScore,
  wordsWithExamples,
} from './quiz';
import type { Example, QuizAnswer, VocabularyWord } from '../types';

function example(id: number, english: string, hindi: string, context: Example['context'] = 'qa'): Example {
  return {
    id,
    wordId: id,
    english,
    hindi,
    context,
    source: 'curated',
    createdAt: '2026-01-01T00:00:00.000Z',
  };
}

function word(
  id: number,
  text: string,
  hindiMeaning: string,
  extra: Partial<VocabularyWord> = {},
): VocabularyWord {
  return {
    id,
    word: text,
    normalizedWord: text.toLowerCase(),
    hindiMeaning,
    definition: `definition of ${text}`,
    partOfSpeech: 'noun',
    category: 'qa',
    formalityNote: null,
    collocations: [`${text} report`],
    commonMistakes: [],
    contentSource: 'curated',
    isFavorite: false,
    notes: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    progress: {
      wordId: id,
      state: 'new',
      ease: 2.5,
      intervalDays: 0,
      dueAt: null,
      reviewCount: 0,
      correctCount: 0,
      incorrectCount: 0,
      consecutiveCorrect: 0,
      srsReps: 0,
      lapses: 0,
      masteryScore: 0,
      lastReviewedAt: null,
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
    examples: [example(id, `Please check the ${text} before the release.`, `कृपया रिलीज़ से पहले ${text} जाँचें।`)],
    ...extra,
  };
}

const WORDS = [
  word(1, 'defect', 'दोष'),
  word(2, 'regression', 'प्रतिगमन'),
  word(3, 'deadline', 'समय सीमा'),
  word(4, 'stakeholder', 'हितधारक'),
  word(5, 'deploy', 'तैनात करना'),
  word(6, 'escalate', 'बढ़ाना'),
];

/** Deterministic PRNG so question order and options never change between runs. */
function seeded(seed = 42): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

describe('quiz building', () => {
  it('builds the requested number of questions with valid answers', () => {
    const { questions, reason } = buildQuiz(wordsWithExamples(WORDS), 8, seeded());

    expect(reason).toBeUndefined();
    expect(questions).toHaveLength(8);
    for (const question of questions) {
      expect(question.options.length).toBeGreaterThanOrEqual(3);
      expect(question.correctIndex).toBeGreaterThanOrEqual(0);
      expect(question.correctIndex).toBeLessThan(question.options.length);
      expect(new Set(question.options.map((option) => option.toLowerCase())).size).toBe(
        question.options.length,
      );
      expect(question.id.length).toBeGreaterThan(0);
      expect(question.explanation.length).toBeGreaterThan(0);
    }
  });

  it('does not repeat the same question id in one quiz', () => {
    const { questions } = buildQuiz(wordsWithExamples(WORDS), 20, seeded(7));
    const ids = questions.map((question) => question.id);

    expect(new Set(ids).size).toBe(ids.length);
  });

  it('caps the quiz at the available questions', () => {
    const { questions } = buildQuiz(wordsWithExamples(WORDS.slice(0, 3)), 50, seeded(3));

    expect(questions.length).toBeGreaterThan(0);
    expect(questions.length).toBeLessThanOrEqual(50);
  });

  it('needs at least four distinct meanings to build a quiz', () => {
    const result = buildQuiz(wordsWithExamples(WORDS.slice(0, 2)), 10, seeded());

    expect(result.questions).toHaveLength(0);
    expect(result.reason).toMatch(/four words/i);
  });

  it('builds fill-in-the-blank questions and removes the target word from the prompt', () => {
    const result = buildFillBlankOnly(wordsWithExamples(WORDS), 4, seeded());

    expect(result.questions.length).toBeGreaterThan(0);
    for (const question of result.questions) {
      expect(question.type).toBe('fill_blank');
      expect(question.prompt).toContain('_____');
      expect(question.options[question.correctIndex]).not.toContain(' ');
    }
  });

  it('returns a helpful reason when no examples contain the word', () => {
    const withoutExamples = WORDS.map((entry) => ({ ...entry, examples: [] }));

    const result = buildFillBlankOnly(wordsWithExamples(withoutExamples), 5, seeded());

    expect(result.questions).toHaveLength(0);
    expect(result.reason).toMatch(/add examples/i);
  });
});

describe('quiz scoring', () => {
  const answers: QuizAnswer[] = [
    { questionId: 'q1', wordId: 1, correct: true, selectedIndex: 0, correctIndex: 0 },
    { questionId: 'q2', wordId: 2, correct: false, selectedIndex: 1, correctIndex: 2 },
    { questionId: 'q3', wordId: 2, correct: false, selectedIndex: 0, correctIndex: 1 },
    { questionId: 'q4', wordId: null, correct: false, selectedIndex: null, correctIndex: 0 },
    { questionId: 'q5', wordId: 3, correct: true, selectedIndex: 3, correctIndex: 3 },
  ];

  it('counts correct answers and rounds the percentage', () => {
    const score = calculateQuizScore(answers.slice(0, 3));

    expect(score.correct).toBe(1);
    expect(score.total).toBe(3);
    expect(score.percent).toBe(33);
  });

  it('returns each incorrect word once and ignores questions without a word', () => {
    const score = calculateQuizScore(answers);

    expect(score.correct).toBe(2);
    expect(score.total).toBe(5);
    expect(score.percent).toBe(40);
    expect(score.incorrectWordIds).toEqual([2]);
  });

  it('handles an empty quiz without dividing by zero', () => {
    expect(calculateQuizScore([])).toEqual({
      correct: 0,
      total: 0,
      percent: 0,
      incorrectWordIds: [],
    });
  });
});
