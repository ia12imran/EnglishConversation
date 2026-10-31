import type { ExampleContext, ImportPreview, ImportRow } from '../types';
import { normalizeWord } from './normalize';
import { detectDelimiter, parseDelimited } from './csv';

const WORD_HEADERS = [
  'word',
  'english',
  'english word',
  'vocabulary',
  'vocab',
  'term',
  'shabd',
  'word (english)',
];

const HINDI_HEADERS = [
  'hindi',
  'meaning',
  'hindi meaning',
  'meaning in hindi',
  'hindi arth',
  'arth',
  'hindi translation',
  'अर्थ',
  'मतलब',
  'हिंदी अर्थ',
];

const COLUMN_ALIASES: Array<{ key: keyof ColumnMap; aliases: string[] }> = [
  { key: 'word', aliases: WORD_HEADERS },
  { key: 'hindiMeaning', aliases: HINDI_HEADERS },
  { key: 'definition', aliases: ['definition', 'simple definition', 'english meaning', 'meaning in english'] },
  { key: 'partOfSpeech', aliases: ['part of speech', 'pos', 'type', 'word type'] },
  { key: 'category', aliases: ['category', 'group', 'topic', 'theme'] },
  { key: 'collocations', aliases: ['collocations', 'collocation', 'common phrases', 'phrases', 'word combinations'] },
  { key: 'commonMistakes', aliases: ['common mistakes', 'mistakes', 'common errors', 'errors'] },
  { key: 'exampleEnglish', aliases: ['example', 'example sentence', 'english example', 'daily example'] },
  { key: 'exampleHindi', aliases: ['example hindi', 'hindi example', 'sentence hindi', 'hindi translation sentence'] },
  { key: 'exampleContext', aliases: ['context', 'example context'] },
];

interface ColumnMap {
  word?: number;
  hindiMeaning?: number;
  definition?: number;
  partOfSpeech?: number;
  category?: number;
  collocations?: number;
  commonMistakes?: number;
  exampleEnglish?: number;
  exampleHindi?: number;
  exampleContext?: number;
}

function headerKey(cell: string): string {
  return cell
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/[():]/g, '')
    .trim();
}

function findColumnMap(headerRow: string[]): ColumnMap | null {
  const keys = headerRow.map(headerKey);
  const map: ColumnMap = {};
  for (const { key, aliases } of COLUMN_ALIASES) {
    const index = keys.findIndex((candidate) => aliases.includes(candidate));
    if (index >= 0) map[key] = index;
  }
  if (map.word === undefined) return null;
  if (map.hindiMeaning === undefined) {
    // Common two-column files: English Word | Hindi Meaning. Only accept a second column
    // when the header row does not describe it as a definition.
    const fallback = keys.findIndex(
      (key, index) =>
        index !== map.word &&
        key.length > 0 &&
        !['definition', 'english meaning', 'part of speech', 'pos', 'category', 'example'].includes(key),
    );
    if (fallback >= 0) map.hindiMeaning = fallback;
  }
  return map;
}

function looksLikeHeader(row: string[]): boolean {
  if (row.length === 0) return false;
  const joined = row.map(headerKey).join(' ');
  return (
    WORD_HEADERS.some((word) => joined.includes(word)) &&
    (HINDI_HEADERS.some((word) => joined.includes(word)) ||
      row.some((cell) => /\bmeaning\b/i.test(cell) || /अर्थ|मतलब/.test(cell)))
  );
}

function splitList(value: string): string[] {
  return value
    .split(/[|;\n]+/)
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 12);
}

function normalizeCategory(value: string): string {
  const cleaned = value.trim().toLowerCase().replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-');
  return cleaned || 'general';
}

function normalizeContext(value: string): ExampleContext {
  const key = value.trim().toLowerCase();
  if (['qa', 'testing', 'quality', 'software testing'].includes(key)) return 'qa';
  if (['meeting', 'meetings', 'discussion', 'office'].includes(key)) return 'meeting';
  if (['email', 'emails', 'mail', 'writing'].includes(key)) return 'email';
  return 'daily';
}

function cell(row: string[], index: number | undefined): string {
  if (index === undefined) return '';
  return (row[index] ?? '').trim();
}

function toImportRow(row: string[], map: ColumnMap, sourceRow: number): ImportRow {
  return {
    word: cell(row, map.word),
    hindiMeaning: cell(row, map.hindiMeaning),
    definition: cell(row, map.definition),
    partOfSpeech: cell(row, map.partOfSpeech),
    category: normalizeCategory(cell(row, map.category)),
    collocations: splitList(cell(row, map.collocations)),
    commonMistakes: splitList(cell(row, map.commonMistakes)),
    exampleEnglish: cell(row, map.exampleEnglish),
    exampleHindi: cell(row, map.exampleHindi),
    exampleContext: normalizeContext(cell(row, map.exampleContext)),
    sourceRow,
  };
}

export interface ParseRowsOptions {
  format: 'csv' | 'excel' | 'text';
}

/**
 * Parses already-split rows (CSV or Excel) into import rows.
 * The first row is treated as a header when recognizable; otherwise the first two
 * columns are treated as word and Hindi meaning.
 */
export function parseTabularRows(rows: string[][], options: ParseRowsOptions): ImportPreview {
  const invalidRows: ImportPreview['invalidRows'] = [];
  const headerIndex = rows.slice(0, 5).findIndex(looksLikeHeader);
  let map: ColumnMap;
  let dataRows: Array<{ row: string[]; index: number }>;

  if (headerIndex >= 0) {
    map = findColumnMap(rows[headerIndex]) ?? { word: 0, hindiMeaning: 1 };
    dataRows = rows.slice(headerIndex + 1).map((row, index) => ({ row, index: headerIndex + index + 2 }));
  } else {
    map = { word: 0, hindiMeaning: 1 };
    dataRows = rows.map((row, index) => ({ row, index: index + 1 }));
  }

  const seen = new Set<string>();
  const parsed: ImportRow[] = [];
  let duplicatesInFile = 0;

  for (const { row, index } of dataRows) {
    const importRow = toImportRow(row, map, index);
    if (!importRow.word || importRow.word.length < 2) {
      if (row.some((value) => value.trim())) {
        invalidRows.push({
          row: index,
          reason: 'Missing or too-short English word',
          raw: row.join(' | ').slice(0, 180),
        });
      }
      continue;
    }
    const key = normalizeWord(importRow.word);
    if (!key) {
      invalidRows.push({ row: index, reason: 'Word has no usable letters', raw: importRow.word });
      continue;
    }
    if (seen.has(key)) {
      duplicatesInFile += 1;
      continue;
    }
    seen.add(key);
    parsed.push(importRow);
  }

  const detectedColumns: Record<string, string> = {};
  for (const key of Object.keys(map) as Array<keyof ColumnMap>) {
    if (map[key] !== undefined) detectedColumns[key] = `column ${(map[key] as number) + 1}`;
  }

  return {
    rows: parsed,
    invalidRows,
    duplicatesInFile,
    detectedColumns,
    format: options.format,
  };
}

/**
 * Parses a plain-text list. Supported separators, in priority order:
 * tab, pipe, " - ", " = ", colon, comma.
 */
export function parsePlainText(text: string): ImportPreview {
  const rows = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  const parsed: ImportRow[] = [];
  const invalidRows: ImportPreview['invalidRows'] = [];
  const seen = new Set<string>();
  let duplicatesInFile = 0;

  const splitLine = (line: string): [string, string] => {
    const cleaned = line.replace(/^\s*(?:\d+[.)]\s*|[-*•]\s*)/, '').trim();
    const candidates: Array<string | RegExp> = ['\t', '|', ' - ', ' = ', ': ', ','];
    for (const separator of candidates) {
      if (typeof separator === 'string') {
        const index = cleaned.indexOf(separator);
        if (index > 0) return [cleaned.slice(0, index), cleaned.slice(index + separator.length)];
      } else {
        const match = cleaned.match(separator);
        if (match && match.index !== undefined && match.index > 0) {
          return [cleaned.slice(0, match.index), cleaned.slice(match.index + match[0].length)];
        }
      }
    }
    return [cleaned, ''];
  };

  rows.forEach((line, index) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('//')) return;
    if (looksLikeHeader(trimmed.split('\t'))) return;
    if (/^(english word|word)\s*[-:|]?\s*(hindi|meaning)/i.test(trimmed)) return;

    const [word, meaning] = splitLine(trimmed).map((value) => value.trim());
    if (!word || word.length < 2) {
      invalidRows.push({ row: index + 1, reason: 'Missing English word', raw: trimmed.slice(0, 180) });
      return;
    }
    const key = normalizeWord(word);
    if (!key) {
      invalidRows.push({ row: index + 1, reason: 'Word has no usable letters', raw: trimmed.slice(0, 180) });
      return;
    }
    if (seen.has(key)) {
      duplicatesInFile += 1;
      return;
    }
    seen.add(key);
    parsed.push({
      word,
      hindiMeaning: meaning,
      definition: '',
      partOfSpeech: '',
      category: 'general',
      collocations: [],
      commonMistakes: [],
      exampleEnglish: '',
      exampleHindi: '',
      exampleContext: 'daily',
      sourceRow: index + 1,
    });
  });

  return {
    rows: parsed,
    invalidRows,
    duplicatesInFile,
    detectedColumns: { word: 'text before separator', hindiMeaning: 'text after separator' },
    format: 'text',
  };
}

export function parseCsvOrText(text: string, extension: string): ImportPreview {
  const normalizedExtension = extension.toLowerCase();
  if (normalizedExtension === '.txt' || normalizedExtension === '.text') {
    return parsePlainText(text);
  }
  const delimiter = detectDelimiter(text);
  return parseTabularRows(parseDelimited(text, delimiter), {
    format: normalizedExtension === '.csv' ? 'csv' : 'text',
  });
}

export function getExtension(fileName: string): string {
  const match = fileName.toLowerCase().match(/\.[a-z0-9]+$/);
  return match ? match[0] : '';
}

/**
 * Converts parsed rows into database-ready values while preserving Hindi exactly.
 * Never injects a generated meaning.
 */
export function toStoredValues(row: ImportRow): {
  word: string;
  normalizedWord: string;
  hindiMeaning: string | null;
} {
  return {
    word: row.word.trim(),
    normalizedWord: normalizeWord(row.word),
    hindiMeaning: row.hindiMeaning.trim() || null,
  };
}

export function findDuplicateWords(
  existing: Array<{ normalizedWord: string }>,
  incoming: ImportRow[],
): Set<string> {
  const existingSet = new Set(existing.map((item) => item.normalizedWord));
  return new Set(incoming.map((row) => normalizeWord(row.word)).filter((word) => existingSet.has(word)));
}

// Re-exported here so tests and callers can import parsing utilities together.
export { detectDelimiter, parseDelimited } from './csv';
