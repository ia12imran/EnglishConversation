export type ExampleContext = 'daily' | 'qa' | 'meeting' | 'email';

export type ContentSource = 'curated' | 'imported' | 'ai' | 'user';

export type LearningState = 'new' | 'learning' | 'review' | 'mastered';

export type ThemePreference = 'system' | 'light' | 'dark';

export type PracticeMode =
  | 'learn'
  | 'quiz'
  | 'fill_blank'
  | 'write_sentence'
  | 'revision'
  | 'speak'
  | 'scenario'
  | 'grammar'
  | 'conversation';

export type EventOutcome = 'correct' | 'incorrect' | 'partial' | 'completed' | 'skipped';

export interface Example {
  id: number;
  wordId: number;
  context: ExampleContext;
  english: string;
  hindi: string | null;
  source: ContentSource;
  createdAt: string;
}

export interface WordProgress {
  wordId: number;
  state: LearningState;
  ease: number;
  intervalDays: number;
  dueAt: string | null;
  reviewCount: number;
  correctCount: number;
  incorrectCount: number;
  consecutiveCorrect: number;
  srsReps: number;
  lapses: number;
  masteryScore: number;
  lastReviewedAt: string | null;
  updatedAt: string;
}

export interface WordSummary {
  id: number;
  word: string;
  normalizedWord: string;
  hindiMeaning: string | null;
  definition: string | null;
  partOfSpeech: string | null;
  category: string;
  formalityNote: string | null;
  collocations: string[];
  commonMistakes: string[];
  contentSource: ContentSource;
  isFavorite: boolean;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  progress: WordProgress;
}

export interface VocabularyWord extends WordSummary {
  examples: Example[];
}

export interface VocabularyInput {
  word: string;
  hindiMeaning: string;
  definition: string;
  partOfSpeech: string;
  category: string;
  formalityNote: string;
  collocations: string[];
  commonMistakes: string[];
  notes: string;
}

export interface ExampleInput {
  context: ExampleContext;
  english: string;
  hindi: string;
}

export interface LearningEvent {
  id: number;
  wordId: number | null;
  mode: PracticeMode;
  outcome: EventOutcome;
  score: number | null;
  day: string;
  details: Record<string, unknown> | null;
  createdAt: string;
}

export interface SentenceIssue {
  tag: string;
  title: string;
  detail: string;
  severity: 'low' | 'medium' | 'high';
}

export interface SentenceFeedback {
  original: string;
  corrected: string;
  score: number;
  issues: SentenceIssue[];
  positives: string[];
  source: 'offline' | 'ai';
  disclaimer: string;
}

export interface SentenceSubmission {
  id: number;
  wordId: number | null;
  mode: PracticeMode;
  prompt: string;
  original: string;
  corrected: string;
  score: number | null;
  issues: SentenceIssue[];
  source: 'offline' | 'ai';
  createdAt: string;
}

export interface QuizAnswer {
  questionId: string;
  wordId: number | null;
  correct: boolean;
  selectedIndex: number | null;
  correctIndex: number;
}

export type QuizQuestionType = 'meaning' | 'reverse_meaning' | 'collocation' | 'fill_blank';

export interface QuizQuestion {
  id: string;
  type: QuizQuestionType;
  wordId: number | null;
  prompt: string;
  hint?: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface DashboardStats {
  totalWords: number;
  learningWords: number;
  masteredWords: number;
  dueCount: number;
  studiedToday: number;
  streak: number;
  quizCorrectToday: number;
  quizTotalToday: number;
  sentenceCount: number;
  dailyTarget: number;
  week: Array<{
    day: string;
    label: string;
    studied: number;
    correct: number;
    total: number;
  }>;
}

export interface ProgressOverview {
  totalWords: number;
  studiedWords: number;
  masteredWords: number;
  difficultWords: number;
  dueCount: number;
  totalCorrect: number;
  totalIncorrect: number;
  sentencesWritten: number;
  wordsStudiedToday: number;
  streak: number;
  week: DashboardStats['week'];
  issueCounts: Array<{ tag: string; label: string; count: number; example: string }>;
  difficult: WordSummary[];
  recentEvents: Array<{
    id: number;
    mode: PracticeMode;
    outcome: EventOutcome;
    word: string | null;
    createdAt: string;
  }>;
}

export interface AppSettings {
  theme: ThemePreference;
  showHindi: boolean;
  dailyTarget: number;
  ttsRate: number;
  aiEnabled: boolean;
  aiBackendUrl: string;
}

export interface AiExampleDraft {
  definition: string;
  partOfSpeech: string;
  formalityNote: string;
  collocations: string[];
  commonMistakes: string[];
  examples: Array<{
    context: ExampleContext;
    english: string;
    hindi: string;
  }>;
}

export interface Collection {
  id: number;
  name: string;
  wordCount: number;
  createdAt: string;
}

export interface ImportRow {
  word: string;
  hindiMeaning: string;
  definition: string;
  partOfSpeech: string;
  category: string;
  collocations: string[];
  commonMistakes: string[];
  exampleEnglish: string;
  exampleHindi: string;
  exampleContext: ExampleContext;
  sourceRow: number;
}

export interface ImportPreview {
  rows: ImportRow[];
  invalidRows: Array<{ row: number; reason: string; raw: string }>;
  duplicatesInFile: number;
  detectedColumns: Record<string, string>;
  format: 'csv' | 'excel' | 'text';
}

export interface ImportResult {
  imported: number;
  duplicates: number;
  meaningsFilled: number;
  examplesAdded: number;
  invalid: number;
  totalRows: number;
  batchId: number;
}

export interface GrammarQuizQuestion {
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface GrammarLesson {
  id: string;
  title: string;
  subtitle: string;
  minutes: number;
  level: 'Start here' | 'Everyday' | 'Go deeper';
  easyIntro: string;
  remember: string;
  rules: Array<{ heading: string; explanation: string; example: string; hindi?: string }>;
  commonMistakes: Array<{ wrong: string; right: string; why: string }>;
  quiz: GrammarQuizQuestion[];
}

export interface ScenarioLine {
  speaker: string;
  english: string;
  hindi?: string;
}

export interface Scenario {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  minutes: number;
  goal: string;
  dialogue: ScenarioLine[];
  phrases: Array<{ english: string; hindi: string; note: string }>;
  yourTurn: {
    prompt: string;
    hindi?: string;
    modelAnswer: string;
  };
}
