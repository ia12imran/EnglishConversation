export const SCHEMA_VERSION = 1;

export const SCHEMA_SQL = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS vocabulary (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  word TEXT NOT NULL,
  normalized_word TEXT NOT NULL,
  hindi_meaning TEXT,
  definition TEXT,
  part_of_speech TEXT,
  category TEXT NOT NULL DEFAULT 'general',
  formality_note TEXT,
  collocations TEXT NOT NULL DEFAULT '[]',
  common_mistakes TEXT NOT NULL DEFAULT '[]',
  content_source TEXT NOT NULL DEFAULT 'user',
  is_favorite INTEGER NOT NULL DEFAULT 0,
  notes TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_vocabulary_normalized
  ON vocabulary(normalized_word);
CREATE INDEX IF NOT EXISTS idx_vocabulary_category ON vocabulary(category);
CREATE INDEX IF NOT EXISTS idx_vocabulary_favorite ON vocabulary(is_favorite);

CREATE TABLE IF NOT EXISTS examples (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  word_id INTEGER NOT NULL REFERENCES vocabulary(id) ON DELETE CASCADE,
  context TEXT NOT NULL DEFAULT 'daily',
  english TEXT NOT NULL,
  hindi TEXT,
  source TEXT NOT NULL DEFAULT 'user',
  created_at TEXT NOT NULL,
  UNIQUE(word_id, english)
);

CREATE INDEX IF NOT EXISTS idx_examples_word ON examples(word_id);

CREATE TABLE IF NOT EXISTS word_progress (
  word_id INTEGER PRIMARY KEY REFERENCES vocabulary(id) ON DELETE CASCADE,
  state TEXT NOT NULL DEFAULT 'new',
  ease REAL NOT NULL DEFAULT 2.5,
  interval_days INTEGER NOT NULL DEFAULT 0,
  due_at TEXT,
  review_count INTEGER NOT NULL DEFAULT 0,
  correct_count INTEGER NOT NULL DEFAULT 0,
  incorrect_count INTEGER NOT NULL DEFAULT 0,
  consecutive_correct INTEGER NOT NULL DEFAULT 0,
  srs_reps INTEGER NOT NULL DEFAULT 0,
  lapses INTEGER NOT NULL DEFAULT 0,
  mastery_score REAL NOT NULL DEFAULT 0,
  last_reviewed_at TEXT,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_progress_due ON word_progress(due_at);
CREATE INDEX IF NOT EXISTS idx_progress_state ON word_progress(state);

CREATE TABLE IF NOT EXISTS learning_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  word_id INTEGER REFERENCES vocabulary(id) ON DELETE SET NULL,
  mode TEXT NOT NULL,
  outcome TEXT NOT NULL,
  score REAL,
  day TEXT NOT NULL,
  details TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_events_day ON learning_events(day);
CREATE INDEX IF NOT EXISTS idx_events_word ON learning_events(word_id);
CREATE INDEX IF NOT EXISTS idx_events_mode ON learning_events(mode);

CREATE TABLE IF NOT EXISTS sentence_submissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  word_id INTEGER REFERENCES vocabulary(id) ON DELETE SET NULL,
  mode TEXT NOT NULL,
  prompt TEXT NOT NULL,
  original TEXT NOT NULL,
  corrected TEXT NOT NULL,
  score REAL,
  issues TEXT NOT NULL DEFAULT '[]',
  source TEXT NOT NULL DEFAULT 'offline',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sentences_created ON sentence_submissions(created_at);

CREATE TABLE IF NOT EXISTS collections (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS collection_words (
  collection_id INTEGER NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
  word_id INTEGER NOT NULL REFERENCES vocabulary(id) ON DELETE CASCADE,
  added_at TEXT NOT NULL,
  PRIMARY KEY (collection_id, word_id)
);

CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS grammar_progress (
  lesson_id TEXT PRIMARY KEY,
  score INTEGER,
  completed_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS scenario_progress (
  scenario_id TEXT PRIMARY KEY,
  completed_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ai_cache (
  cache_key TEXT PRIMARY KEY,
  content TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS import_batches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  file_name TEXT NOT NULL,
  imported_count INTEGER NOT NULL,
  duplicate_count INTEGER NOT NULL,
  invalid_count INTEGER NOT NULL,
  created_at TEXT NOT NULL
);
`;

export const MIGRATIONS: Array<{ version: number; sql: string }> = [
  {
    version: 1,
    sql: SCHEMA_SQL,
  },
];
