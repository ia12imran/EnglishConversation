import { describe, expect, it } from 'vitest';
import {
  findDuplicateWords,
  getExtension,
  parseCsvOrText,
  parsePlainText,
  parseTabularRows,
  toStoredValues,
} from './importParser';
import { parseDelimited } from './csv';

describe('CSV parsing', () => {
  it('parses a quoted CSV and preserves Hindi exactly', () => {
    const csv = [
      'Word,Hindi Meaning,Definition,Part of Speech,Category,Collocations,Example,Example Hindi,Context',
      '"follow up","अनुसरण करना","to check progress","phrasal verb","email","follow up with | follow up on","I will follow up with the client, tomorrow.","मैं कल ग्राहक से संपर्क करूँगा।","email"',
    ].join('\n');

    const preview = parseCsvOrText(csv, '.csv');

    expect(preview.format).toBe('csv');
    expect(preview.rows).toHaveLength(1);
    expect(preview.rows[0].word).toBe('follow up');
    expect(preview.rows[0].hindiMeaning).toBe('अनुसरण करना');
    // The comma inside quotes must stay in the field.
    expect(preview.rows[0].exampleEnglish).toBe('I will follow up with the client, tomorrow.');
    expect(preview.rows[0].exampleHindi).toBe('मैं कल ग्राहक से संपर्क करूँगा।');
    expect(preview.rows[0].collocations).toEqual(['follow up with', 'follow up on']);
    expect(preview.rows[0].exampleContext).toBe('email');
  });

  it('accepts a headerless two-column file', () => {
    const preview = parseCsvOrText('defect,दोष\nregression,प्रतिगमन', '.csv');

    expect(preview.rows.map((row) => row.word)).toEqual(['defect', 'regression']);
    expect(preview.rows.map((row) => row.hindiMeaning)).toEqual(['दोष', 'प्रतिगमन']);
    expect(preview.detectedColumns.word).toBe('column 1');
  });

  it('skips blank rows and reports invalid words without inventing meanings', () => {
    const csv = 'word,hindi\n\nx,छोटा\nvalid,वैध\n,खाली';

    const preview = parseCsvOrText(csv, '.csv');

    expect(preview.rows.map((row) => row.word)).toEqual(['valid']);
    expect(preview.rows[0].hindiMeaning).toBe('वैध');
    // One word is too short, and one row has no English word at all.
    expect(preview.invalidRows).toHaveLength(2);
    expect(preview.invalidRows[0].reason).toMatch(/too-short/i);
    expect(preview.invalidRows[1].reason).toMatch(/missing/i);
    expect(preview.invalidRows[1].raw).toContain('खाली');
  });

  it('normalizes the category and unknown contexts', () => {
    const rows = parseTabularRows(
      [
        ['Word', 'Hindi Meaning', 'Category', 'Context'],
        ['Deploy', 'तैनात करना', 'Release Management!', 'unknown'],
      ],
      { format: 'excel' },
    );

    expect(rows.rows[0].category).toBe('release-management');
    expect(rows.rows[0].exampleContext).toBe('daily');
  });
});

describe('duplicate handling', () => {
  it('removes duplicates inside a file using normalized spelling', () => {
    const csv = [
      'word,hindi',
      'follow up,अनुसरण करना',
      'Follow-Up,फिर से संपर्क',
      '  follow   up  ,दोहराव',
      'deadline,समय सीमा',
    ].join('\n');

    const preview = parseCsvOrText(csv, '.csv');

    expect(preview.rows.map((row) => row.word)).toEqual(['follow up', 'deadline']);
    expect(preview.duplicatesInFile).toBe(2);
    // The first occurrence wins; display text and Hindi are preserved.
    expect(preview.rows[0].hindiMeaning).toBe('अनुसरण करना');
  });

  it('finds incoming duplicates that already exist in the database', () => {
    const incoming = parsePlainText('Follow-Up - अनुसरण करना\nRegression - प्रतिगमन\nNew Word - नया').rows;

    const duplicates = findDuplicateWords(
      [{ normalizedWord: 'follow up' }, { normalizedWord: 'regression' }],
      incoming,
    );

    expect(duplicates).toEqual(new Set(['follow up', 'regression']));
  });

  it('does not treat different words with shared prefixes as duplicates', () => {
    const preview = parsePlainText('test - परीक्षण\ntester - परीक्षक\ntesting - परीक्षण करना').rows;

    expect(preview.map((row) => row.word)).toEqual(['test', 'tester', 'testing']);
  });
});

describe('plain text parsing', () => {
  it('supports common separators, numbering, comments, and repeated headers', () => {
    const text = [
      '\uFEFF# Office words',
      'Word - Hindi Meaning',
      '1. deadline - समय सीमा',
      '2) escalate | बढ़ाना',
      '- stakeholder\tहितधारक',
      'scope = दायरा',
      'blocker: अड़चन',
      '',
      '// ignored comment',
    ].join('\n');

    const preview = parsePlainText(text);

    expect(preview.format).toBe('text');
    expect(preview.rows.map((row) => row.word)).toEqual([
      'deadline',
      'escalate',
      'stakeholder',
      'scope',
      'blocker',
    ]);
    expect(preview.rows.map((row) => row.hindiMeaning)).toEqual([
      'समय सीमा',
      'बढ़ाना',
      'हितधारक',
      'दायरा',
      'अड़चन',
    ]);
    expect(preview.invalidRows).toHaveLength(0);
  });

  it('keeps a word with no meaning instead of generating one', () => {
    const preview = parsePlainText('backlog');

    expect(preview.rows[0].word).toBe('backlog');
    expect(preview.rows[0].hindiMeaning).toBe('');
    expect(preview.rows[0].definition).toBe('');
  });
});

describe('stored values', () => {
  it('trims display text, normalizes the key, and keeps null meaning', () => {
    const stored = toStoredValues({
      word: '  Follow-Up  ',
      hindiMeaning: '   ',
      definition: '',
      partOfSpeech: '',
      category: 'general',
      collocations: [],
      commonMistakes: [],
      exampleEnglish: '',
      exampleHindi: '',
      exampleContext: 'daily',
      sourceRow: 1,
    });

    expect(stored.word).toBe('Follow-Up');
    expect(stored.normalizedWord).toBe('follow up');
    expect(stored.hindiMeaning).toBeNull();
  });

  it('detects file extensions case-insensitively', () => {
    expect(getExtension('VOCAB.CSV')).toBe('.csv');
    expect(getExtension('no-extension')).toBe('');
  });
});

describe('CSV primitives', () => {
  it('handles escaped quotes and newlines inside quoted fields', () => {
    const rows = parseDelimited('a,"line 1\nline 2","say ""hi"""\n', ',');

    expect(rows).toEqual([
      ['a', 'line 1\nline 2', 'say "hi"'],
    ]);
  });
});
