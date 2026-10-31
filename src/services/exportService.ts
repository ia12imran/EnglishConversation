import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import * as Sharing from 'expo-sharing';
import { getAllWordsForExport } from '../db/vocabularyRepo';
import {
  getEventsForExport,
  getSentenceSubmissionsForExport,
} from '../db/progressRepo';
import { getSettings } from '../db/settingsRepo';
import { getDatabase } from '../db/database';
import { toCsv } from '../lib/csv';
import { CONTEXT_LABELS } from '../constants';
import type { VocabularyWord } from '../types';

function examplesByContext(word: VocabularyWord, context: string): string {
  return word.examples
    .filter((example) => example.context === context)
    .map((example) => example.english)
    .join(' || ');
}

function examplesHindi(word: VocabularyWord): string {
  return word.examples.map((example) => example.hindi).filter(Boolean).join(' || ');
}

function stamp(): string {
  return new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
}

async function shareFile(fileName: string, content: string, mimeType: string): Promise<string> {
  if (Platform.OS === 'web') {
    // Trigger a normal browser download; the share sheet does not exist on web.
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = fileName;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return fileName;
  }

  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('Sharing is not available on this device.');
  }
  const file = new File(Paths.cache, fileName);
  await file.write(content);
  await Sharing.shareAsync(file.uri, {
    mimeType,
    dialogTitle: 'Export Office English Builder data',
    UTI: mimeType === 'text/csv' ? 'public.comma-separated-values-text' : 'public.json',
  });
  return file.uri;
}

export async function exportVocabularyCsv(): Promise<string> {
  const words = await getAllWordsForExport();
  const header = [
    'English Word',
    'Hindi Meaning',
    'Definition',
    'Part of Speech',
    'Category',
    'Formality Note',
    'Collocations',
    'Common Mistakes',
    'Daily Office Example',
    'QA Example',
    'Email Example',
    'Meeting Example',
    'Example Hindi Translations',
    'Favorite',
    'Content Source',
    'State',
    'Mastery Score',
    'Review Count',
    'Correct Count',
    'Incorrect Count',
    'Due Date',
  ];

  const rows = words.map((word) => [
    word.word,
    word.hindiMeaning ?? '',
    word.definition ?? '',
    word.partOfSpeech ?? '',
    word.category,
    word.formalityNote ?? '',
    word.collocations.join(' | '),
    word.commonMistakes.join(' | '),
    examplesByContext(word, 'daily'),
    examplesByContext(word, 'qa'),
    examplesByContext(word, 'email'),
    examplesByContext(word, 'meeting'),
    examplesHindi(word),
    word.isFavorite ? 'yes' : 'no',
    word.contentSource,
    word.progress.state,
    String(Math.round(word.progress.masteryScore)),
    String(word.progress.reviewCount),
    String(word.progress.correctCount),
    String(word.progress.incorrectCount),
    word.progress.dueAt ?? '',
  ]);

  // The BOM helps Excel open Hindi text as UTF-8.
  const csv = `\uFEFF${toCsv([header, ...rows])}`;
  return shareFile(`office-english-vocabulary-${stamp()}.csv`, csv, 'text/csv');
}

export async function exportProgressJson(): Promise<string> {
  const db = await getDatabase();
  const [words, events, sentences, settings, grammar, scenarios] = await Promise.all([
    getAllWordsForExport(),
    getEventsForExport(),
    getSentenceSubmissionsForExport(),
    getSettings(),
    db.getAllAsync<Record<string, unknown>>('SELECT * FROM grammar_progress ORDER BY completed_at'),
    db.getAllAsync<Record<string, unknown>>('SELECT * FROM scenario_progress ORDER BY completed_at'),
  ]);

  const payload = {
    format: 'office-english-builder-progress',
    version: 1,
    exportedAt: new Date().toISOString(),
    note: 'AI access tokens are never included in exports.',
    settings,
    vocabulary: words,
    learningEvents: events,
    sentenceSubmissions: sentences,
    grammarProgress: grammar,
    scenarioProgress: scenarios,
  };

  return shareFile(
    `office-english-progress-${stamp()}.json`,
    JSON.stringify(payload, null, 2),
    'application/json',
  );
}

export function exampleContextLabel(context: string): string {
  return CONTEXT_LABELS[context] ?? context;
}
