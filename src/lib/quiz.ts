import type { Example, QuizAnswer, QuizQuestion, QuizQuestionType, VocabularyWord } from '../types';
import { shuffle } from './utils';
import { normalizeForComparison } from './normalize';

interface QuizWord {
  id: number;
  word: string;
  hindiMeaning: string | null;
  definition: string | null;
  partOfSpeech: string | null;
  collocations: string[];
  examples: Example[];
}

export interface QuizBuildResult {
  questions: QuizQuestion[];
  reason?: string;
}

function prepareOptions(correct: string, distractors: string[], random: () => number): { options: string[]; correctIndex: number } | null {
  const uniqueDistractors = Array.from(
    new Set(distractors.map((item) => item.trim()).filter((item) => item.length > 0)),
  ).filter((item) => normalizeForComparison(item) !== normalizeForComparison(correct));
  if (uniqueDistractors.length < 2) return null;
  const chosen = shuffle(uniqueDistractors, random).slice(0, 3);
  const options = shuffle([correct, ...chosen], random);
  return { options, correctIndex: options.findIndex((option) => option === correct) };
}

function replacementPattern(word: string): RegExp {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\b${escaped}\\b`, 'i');
}

function buildMeaningQuestions(words: QuizWord[], random: () => number): QuizQuestion[] {
  const eligible = words.filter((word) => word.hindiMeaning && word.hindiMeaning.trim().length > 0);
  const questions: QuizQuestion[] = [];
  for (const word of shuffle(eligible, random)) {
    const result = prepareOptions(
      word.hindiMeaning as string,
      eligible.filter((entry) => entry.id !== word.id).map((entry) => entry.hindiMeaning as string),
      random,
    );
    if (!result) continue;
    questions.push({
      id: `meaning-${word.id}`,
      type: 'meaning',
      wordId: word.id,
      prompt: `What does “${word.word}” mean?`,
      hint: word.partOfSpeech ?? undefined,
      options: result.options,
      correctIndex: result.correctIndex,
      explanation: `${word.word} means “${word.hindiMeaning}”. ${
        word.definition ? `In simple English: ${word.definition}` : ''
      }`.trim(),
    });
  }
  return questions;
}

function buildReverseQuestions(words: QuizWord[], random: () => number): QuizQuestion[] {
  const eligible = words.filter((word) => word.hindiMeaning && word.hindiMeaning.trim().length > 0);
  const questions: QuizQuestion[] = [];
  for (const word of shuffle(eligible, random)) {
    const result = prepareOptions(
      word.word,
      eligible.filter((entry) => entry.id !== word.id).map((entry) => entry.word),
      random,
    );
    if (!result) continue;
    questions.push({
      id: `reverse-${word.id}`,
      type: 'reverse_meaning',
      wordId: word.id,
      prompt: `Which word means “${word.hindiMeaning}”?`,
      hint: word.definition ?? undefined,
      options: result.options,
      correctIndex: result.correctIndex,
      explanation: `“${word.hindiMeaning}” is ${word.word}. Example: ${
        word.examples[0]?.english ?? 'Add an example to see one here.'
      }`,
    });
  }
  return questions;
}

function buildCollocationQuestions(words: QuizWord[], random: () => number): QuizQuestion[] {
  const eligible = words.filter((word) => word.collocations.length > 0);
  const allCollocations = eligible.flatMap((word) => word.collocations);
  const questions: QuizQuestion[] = [];
  for (const word of shuffle(eligible, random)) {
    const correct = word.collocations[0];
    const result = prepareOptions(
      correct,
      allCollocations.filter((phrase) => phrase !== correct),
      random,
    );
    if (!result) continue;
    questions.push({
      id: `collocation-${word.id}`,
      type: 'collocation',
      wordId: word.id,
      prompt: `Which phrase is a natural collocation for “${word.word}”?`,
      options: result.options,
      correctIndex: result.correctIndex,
      explanation: `“${correct}” is a common word combination. ${
        word.definition ? `Meaning: ${word.definition}` : ''
      }`.trim(),
    });
  }
  return questions;
}

function buildFillBlankQuestions(words: QuizWord[], random: () => number): QuizQuestion[] {
  const allWords = words.map((word) => word.word);
  const questions: QuizQuestion[] = [];
  for (const word of shuffle(words, random)) {
    const example = word.examples.find((entry) => replacementPattern(word.word).test(entry.english));
    if (!example) continue;
    const prompt = example.english.replace(replacementPattern(word.word), '_____');
    const result = prepareOptions(
      word.word,
      allWords.filter((candidate) => normalizeForComparison(candidate) !== normalizeForComparison(word.word)),
      random,
    );
    if (!result) continue;
    questions.push({
      id: `fill-${word.id}-${example.id}`,
      type: 'fill_blank',
      wordId: word.id,
      prompt,
      hint: `${example.context.toUpperCase()} · ${word.partOfSpeech ?? 'word'}`,
      options: result.options,
      correctIndex: result.correctIndex,
      explanation: `“${word.word}” fits this sentence. ${
        word.definition ? `It means: ${word.definition}` : ''
      }${example.hindi ? `\nHindi: ${example.hindi}` : ''}`,
    });
  }
  return questions;
}

const TYPE_ORDER: QuizQuestionType[] = ['meaning', 'fill_blank', 'reverse_meaning', 'collocation'];

export function buildQuiz(
  words: QuizWord[],
  count: number,
  random: () => number = Math.random,
): QuizBuildResult {
  const withExamples = words.map((word) => ({ ...word, examples: word.examples ?? [] }));
  const pools: Record<QuizQuestionType, QuizQuestion[]> = {
    meaning: buildMeaningQuestions(withExamples, random),
    reverse_meaning: buildReverseQuestions(withExamples, random),
    collocation: buildCollocationQuestions(withExamples, random),
    fill_blank: buildFillBlankQuestions(withExamples, random),
  };

  const available = TYPE_ORDER.reduce((sum, type) => sum + pools[type].length, 0);
  if (available === 0) {
    return {
      questions: [],
      reason:
        'Quiz questions need at least four words with Hindi meanings. Import more words with meanings, or add meanings to existing words.',
    };
  }

  const questions: QuizQuestion[] = [];
  let index = 0;
  while (questions.length < count && questions.length < available) {
    const type = TYPE_ORDER[index % TYPE_ORDER.length];
    const pool = pools[type];
    if (pool.length > 0) {
      questions.push(pool.shift() as QuizQuestion);
    }
    index += 1;
    if (index > available * 4) break;
  }

  return { questions: shuffle(questions, random) };
}

export function buildFillBlankOnly(
  words: QuizWord[],
  count: number,
  random: () => number = Math.random,
): QuizBuildResult {
  const questions = buildFillBlankQuestions(
    words.map((word) => ({ ...word, examples: word.examples ?? [] })),
    random,
  );
  if (questions.length === 0) {
    return {
      questions: [],
      reason:
        'Fill-in-the-blanks needs sentences that contain the word. The starter pack has these; imported words unlock this mode after you add examples.',
    };
  }
  return { questions: shuffle(questions, random).slice(0, count) };
}

export function calculateQuizScore(answers: QuizAnswer[]): {
  correct: number;
  total: number;
  percent: number;
  incorrectWordIds: number[];
} {
  const correct = answers.filter((answer) => answer.correct).length;
  const total = answers.length;
  return {
    correct,
    total,
    percent: total === 0 ? 0 : Math.round((correct / total) * 100),
    incorrectWordIds: Array.from(
      new Set(
        answers
          .filter((answer) => !answer.correct && answer.wordId !== null)
          .map((answer) => answer.wordId as number),
      ),
    ),
  };
}

export function wordsWithExamples(words: VocabularyWord[]): QuizWord[] {
  return words.map(({ id, word, hindiMeaning, definition, partOfSpeech, collocations, examples }) => ({
    id,
    word,
    hindiMeaning,
    definition,
    partOfSpeech,
    collocations,
    examples,
  }));
}
