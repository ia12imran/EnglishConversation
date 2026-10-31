export interface SrsInput {
  ease: number;
  intervalDays: number;
  srsReps: number;
  lapses: number;
  reviewCount: number;
}

export interface SrsResult {
  ease: number;
  intervalDays: number;
  srsReps: number;
  lapses: number;
  reviewCount: number;
  dueAt: string;
}

/**
 * A compact SM-2 style scheduler.
 * quality: 0-2 = forgot / wrong, 3 = hard, 4 = good, 5 = easy.
 */
export function scheduleReview(input: SrsInput, quality: number, now: Date = new Date()): SrsResult {
  const q = Math.max(0, Math.min(5, Math.round(quality)));
  let ease = input.ease || 2.5;
  let interval = input.intervalDays;
  let reps = input.srsReps;
  let lapses = input.lapses;

  ease = Math.max(1.3, Math.min(2.8, ease + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))));

  if (q < 3) {
    reps = 0;
    lapses += 1;
    interval = 1;
  } else {
    reps += 1;
    if (reps === 1) {
      interval = q >= 5 ? 2 : 1;
    } else if (reps === 2) {
      interval = q >= 5 ? 5 : 3;
    } else {
      const factor = q === 3 ? Math.min(ease, 1.6) : q === 5 ? ease * 1.2 : ease;
      interval = Math.max(1, Math.round(Math.max(interval, 1) * factor));
    }
    // Keep scheduling useful for a daily study habit and avoid runaway intervals.
    interval = Math.min(interval, 365);
  }

  const due = new Date(now.getTime() + interval * 86_400_000);
  return {
    ease: Math.round(ease * 100) / 100,
    intervalDays: interval,
    srsReps: reps,
    lapses,
    reviewCount: input.reviewCount + 1,
    dueAt: due.toISOString(),
  };
}

export function nextStateForSchedule(
  currentState: string,
  masteryScore: number,
  consecutiveCorrect: number,
): 'new' | 'learning' | 'review' | 'mastered' {
  if (currentState === 'new') return 'learning';
  if (masteryScore >= 82 && consecutiveCorrect >= 3) return 'mastered';
  if (masteryScore >= 45) return 'review';
  return 'learning';
}
