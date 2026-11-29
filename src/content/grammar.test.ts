import { describe, expect, it } from 'vitest';
import { GRAMMAR_LESSONS } from './grammar';

describe('grammar lessons', () => {
  it('has a complete, beginner-friendly lesson for every entry', () => {
    expect(GRAMMAR_LESSONS.length).toBeGreaterThanOrEqual(13);

    const ids = new Set<string>();
    for (const lesson of GRAMMAR_LESSONS) {
      expect(ids.has(lesson.id)).toBe(false);
      ids.add(lesson.id);

      expect(lesson.title.length).toBeGreaterThan(0);
      expect(lesson.subtitle.length).toBeGreaterThan(0);
      expect(lesson.minutes).toBeGreaterThan(0);
      expect(['Start here', 'Everyday', 'Go deeper']).toContain(lesson.level);
      expect(lesson.easyIntro.length).toBeGreaterThan(20);
      expect(lesson.remember.length).toBeGreaterThan(10);

      expect(lesson.rules.length).toBeGreaterThanOrEqual(3);
      for (const rule of lesson.rules) {
        expect(rule.heading.length).toBeGreaterThan(0);
        expect(rule.explanation.length).toBeGreaterThan(0);
        expect(rule.example.length).toBeGreaterThan(0);
      }

      expect(lesson.commonMistakes.length).toBeGreaterThanOrEqual(3);
      for (const mistake of lesson.commonMistakes) {
        expect(mistake.wrong.length).toBeGreaterThan(0);
        expect(mistake.right.length).toBeGreaterThan(0);
        expect(mistake.why.length).toBeGreaterThan(0);
      }

      expect(lesson.quiz.length).toBeGreaterThanOrEqual(3);
      for (const question of lesson.quiz) {
        expect(question.options.length).toBeGreaterThanOrEqual(2);
        expect(question.correctIndex).toBeGreaterThanOrEqual(0);
        expect(question.correctIndex).toBeLessThan(question.options.length);
        expect(question.explanation.length).toBeGreaterThan(0);
        expect(new Set(question.options).size).toBe(question.options.length);
      }
    }
  });
});
