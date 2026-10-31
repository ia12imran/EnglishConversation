import { describe, expect, it } from 'vitest';
import { nextStateForSchedule, scheduleReview, type SrsInput } from './srs';

const NOW = new Date('2026-10-31T09:00:00.000Z');

const FRESH: SrsInput = {
  ease: 2.5,
  intervalDays: 0,
  srsReps: 0,
  lapses: 0,
  reviewCount: 0,
};

function daysBetween(iso: string, from: Date): number {
  return Math.round((new Date(iso).getTime() - from.getTime()) / 86_400_000);
}

describe('SM-2 style scheduling', () => {
  it('schedules the first good answer for tomorrow', () => {
    const result = scheduleReview(FRESH, 4, NOW);

    expect(result.intervalDays).toBe(1);
    expect(result.srsReps).toBe(1);
    expect(result.reviewCount).toBe(1);
    expect(daysBetween(result.dueAt, NOW)).toBe(1);
  });

  it('gives an easy first answer a longer interval than a good one', () => {
    const good = scheduleReview(FRESH, 4, NOW);
    const easy = scheduleReview(FRESH, 5, NOW);

    expect(easy.intervalDays).toBe(2);
    expect(easy.intervalDays).toBeGreaterThan(good.intervalDays);
  });

  it('grows the interval on repeated correct answers', () => {
    const first = scheduleReview(FRESH, 4, NOW);
    const second = scheduleReview(first, 4, new Date(first.dueAt));
    const third = scheduleReview(second, 4, new Date(second.dueAt));

    expect(second.intervalDays).toBe(3);
    expect(third.intervalDays).toBeGreaterThanOrEqual(4);
    expect(third.srsReps).toBe(3);
    expect(third.reviewCount).toBe(3);
  });

  it('resets repetitions and counts a lapse when the word is forgotten', () => {
    const learned = scheduleReview(FRESH, 5, NOW);
    const forgotten = scheduleReview(learned, 2, new Date(learned.dueAt));

    expect(forgotten.srsReps).toBe(0);
    expect(forgotten.lapses).toBe(1);
    expect(forgotten.intervalDays).toBe(1);
    expect(daysBetween(forgotten.dueAt, new Date(learned.dueAt))).toBe(1);
    expect(forgotten.reviewCount).toBe(2);
  });

  it('treats quality 3 as hard but still successful', () => {
    const result = scheduleReview({ ...FRESH, srsReps: 2, intervalDays: 3 }, 3, NOW);

    expect(result.srsReps).toBe(3);
    expect(result.lapses).toBe(0);
    expect(result.intervalDays).toBeGreaterThanOrEqual(1);
  });

  it('clamps ease between 1.3 and 2.8', () => {
    let ease = 9;
    for (let i = 0; i < 20; i += 1) {
      ease = scheduleReview({ ...FRESH, ease }, 0, NOW).ease;
    }
    expect(ease).toBe(1.3);

    let high = 0.5;
    for (let i = 0; i < 20; i += 1) {
      high = scheduleReview({ ...FRESH, ease: high }, 5, NOW).ease;
    }
    expect(high).toBe(2.8);
  });

  it('never exceeds one year and never schedules in the past', () => {
    const result = scheduleReview(
      { ease: 2.8, intervalDays: 360, srsReps: 12, lapses: 0, reviewCount: 40 },
      5,
      NOW,
    );

    expect(result.intervalDays).toBeLessThanOrEqual(365);
    expect(new Date(result.dueAt).getTime()).toBeGreaterThan(NOW.getTime());
  });

  it('rounds out-of-range quality instead of producing invalid intervals', () => {
    const result = scheduleReview(FRESH, 99, NOW);

    expect(result.intervalDays).toBeGreaterThan(0);
    expect(Number.isFinite(result.ease)).toBe(true);
    expect(result.dueAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it('advances learning state only from assessed performance', () => {
    expect(nextStateForSchedule('new', 0, 0)).toBe('learning');
    expect(nextStateForSchedule('learning', 50, 1)).toBe('review');
    expect(nextStateForSchedule('review', 82, 3)).toBe('mastered');
    expect(nextStateForSchedule('review', 82, 2)).toBe('review');
    expect(nextStateForSchedule('review', 30, 5)).toBe('learning');
  });
});
