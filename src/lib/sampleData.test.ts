import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseCsvOrText } from './importParser';
import { normalizeWord } from './normalize';

const root = resolve(__dirname, '../..');

describe('sample import files', () => {
  it('parses the complete CSV sample with Hindi meanings and examples', () => {
    const text = readFileSync(resolve(root, 'sample-data/vocabulary-sample.csv'), 'utf8');
    const preview = parseCsvOrText(text, '.csv');

    expect(preview.invalidRows).toHaveLength(0);
    expect(preview.duplicatesInFile).toBe(0);
    expect(preview.rows.length).toBeGreaterThanOrEqual(20);

    for (const row of preview.rows) {
      expect(row.word.length).toBeGreaterThan(1);
      expect(row.hindiMeaning.length).toBeGreaterThan(0);
      expect(row.definition.length).toBeGreaterThan(0);
      expect(row.exampleEnglish.toLowerCase()).toContain(row.word.toLowerCase());
      expect(row.exampleHindi.length).toBeGreaterThan(0);
    }

    const keys = preview.rows.map((row) => normalizeWord(row.word));
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('parses the plain-text sample and ignores its comments', () => {
    const text = readFileSync(resolve(root, 'sample-data/vocabulary-sample.txt'), 'utf8');
    const preview = parseCsvOrText(text, '.txt');

    expect(preview.invalidRows).toHaveLength(0);
    expect(preview.duplicatesInFile).toBe(0);
    expect(preview.rows.length).toBeGreaterThanOrEqual(10);
    expect(preview.rows.every((row) => row.hindiMeaning.length > 0)).toBe(true);
  });
});
