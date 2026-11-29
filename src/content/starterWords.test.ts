import { describe, expect, it } from 'vitest';
import { STARTER_WORDS } from './starterWords';

const keyOf = (word: string) =>
  word
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

describe('curated starter content', () => {
  it('contains at least 140 complete, unique words', () => {
    expect(STARTER_WORDS.length).toBeGreaterThanOrEqual(140);

    const seen = new Set<string>();
    for (const entry of STARTER_WORDS) {
      const key = keyOf(entry.word);
      expect(seen.has(key)).toBe(false);
      seen.add(key);

      expect(entry.word.length).toBeGreaterThan(1);
      expect(entry.hindiMeaning.length).toBeGreaterThan(0);
      expect(entry.definition.length).toBeGreaterThan(0);
      expect(entry.partOfSpeech.length).toBeGreaterThan(0);
      expect(entry.category.length).toBeGreaterThan(0);
      expect(entry.formalityNote.length).toBeGreaterThan(0);
      expect(entry.collocations.length).toBeGreaterThan(0);
      expect(entry.commonMistakes.length).toBeGreaterThan(0);
      expect(entry.examples).toHaveLength(3);

      for (const example of entry.examples) {
        expect(example.english.length).toBeGreaterThan(0);
        expect(example.hindi.length).toBeGreaterThan(0);
        expect(example.context.length).toBeGreaterThan(0);
      }
    }
  });
});
