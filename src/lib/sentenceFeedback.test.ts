import { describe, expect, it } from 'vitest';
import { analyzeSentence } from './sentenceFeedback';

const OPTIONS = {
  targetWord: 'discuss',
  collocations: ['discuss the issue', 'discuss with the team'],
  register: 'professional' as const,
};

describe('offline sentence feedback', () => {
  it('corrects “discuss about” and credits the target word', () => {
    const feedback = analyzeSentence('We will discuss about the defect in the meeting', OPTIONS);

    expect(feedback.corrected).toBe('We will discuss the defect in the meeting.');
    expect(feedback.issues.some((issue) => issue.tag === 'preposition')).toBe(true);
    expect(feedback.positives.some((line) => line.includes('discuss'))).toBe(true);
    expect(feedback.source).toBe('offline');
    expect(feedback.disclaimer).toMatch(/cannot fully assess/i);
  });

  it('flags “I am agree” as a high-severity grammar issue', () => {
    const feedback = analyzeSentence('I am agree with your point about the release', OPTIONS);

    expect(feedback.corrected).toContain('I agree with your point');
    const issue = feedback.issues.find((entry) => entry.tag === 'grammar');
    expect(issue?.severity).toBe('high');
    expect(feedback.score).toBeLessThan(100);
  });

  it('recognizes a simple inflection of the target word', () => {
    const feedback = analyzeSentence('We discussed the issue with the QA team yesterday', OPTIONS);

    expect(feedback.issues.some((issue) => issue.tag === 'target_word')).toBe(false);
    expect(feedback.positives.some((line) => line.includes('discuss'))).toBe(true);
    // The collocation credit is exact-match only; an inflected verb is not claimed as natural use.
    expect(feedback.positives.some((line) => line.includes('discuss the issue'))).toBe(false);
  });

  it('flags a missing target word', () => {
    const feedback = analyzeSentence('The meeting was postponed until next week', OPTIONS);

    const issue = feedback.issues.find((entry) => entry.tag === 'target_word');
    expect(issue?.title).toContain('discuss');
    expect(issue?.severity).toBe('high');
  });

  it('returns guidance for an empty sentence instead of a fake score', () => {
    const feedback = analyzeSentence('   ', OPTIONS);

    expect(feedback.score).toBe(0);
    expect(feedback.corrected).toBe('');
    expect(feedback.issues).toHaveLength(1);
    expect(feedback.issues[0].title).toMatch(/write a sentence/i);
    expect(feedback.positives).toHaveLength(0);
  });

  it('adds a full stop, capitalizes the first letter, and collapses extra spaces', () => {
    const feedback = analyzeSentence('  we   need to discuss   the issue  ', OPTIONS);

    expect(feedback.corrected).toBe('We need to discuss the issue.');
    expect(feedback.issues.some((issue) => issue.tag === 'punctuation')).toBe(true);
  });

  it('rewrites chat-style forms and asks for more detail in short sentences', () => {
    const feedback = analyzeSentence('gonna discuss stuff', OPTIONS);

    expect(feedback.corrected).toMatch(/going to discuss/i);
    expect(feedback.issues.some((issue) => issue.tag === 'tone')).toBe(true);
    expect(feedback.issues.some((issue) => issue.title.includes('more detail'))).toBe(true);
  });

  it('flags Indian-office phrases that are unclear internationally', () => {
    const feedback = analyzeSentence('Please revert back and do the needful at the earliest', {
      targetWord: 'revert',
    });

    expect(feedback.corrected).toContain('reply');
    expect(feedback.corrected).toContain('please take the necessary action');
    expect(feedback.issues.some((issue) => issue.title.includes('Revert back'))).toBe(true);
    expect(feedback.issues.some((issue) => issue.title.includes('needful'))).toBe(true);
  });

  it('deduplicates identical issues and keeps the score bounded', () => {
    const feedback = analyzeSentence(
      'I am agree, I am agree, I am agree about the plan for the release',
      { targetWord: 'agree' },
    );

    const grammarTitles = feedback.issues.filter((issue) => issue.tag === 'grammar').map((issue) => issue.title);
    expect(new Set(grammarTitles).size).toBe(grammarTitles.length);
    expect(feedback.score).toBeGreaterThanOrEqual(0);
    expect(feedback.score).toBeLessThanOrEqual(100);
  });

  it('does not claim a perfect result when only limited checks ran', () => {
    const feedback = analyzeSentence('We will discuss the issue with the team tomorrow.', OPTIONS);

    expect(feedback.issues).toHaveLength(0);
    expect(feedback.positives).toContain('No issues found by the offline checks.');
    expect(feedback.disclaimer).toMatch(/limited/i);
  });
});
