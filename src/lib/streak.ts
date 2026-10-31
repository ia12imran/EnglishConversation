import { toLocalDayKey } from './dates';
import type { DashboardStats } from '../types';

export function calculateStreak(activeDays: Iterable<string>, today: string = toLocalDayKey()): number {
  const days = new Set(activeDays);
  if (days.size === 0) return 0;

  const todayDate = new Date(`${today}T12:00:00`);
  let cursor = new Date(todayDate);
  if (!days.has(today)) {
    cursor = new Date(todayDate.getTime() - 86_400_000);
  }

  let streak = 0;
  while (days.has(toLocalDayKey(cursor))) {
    streak += 1;
    cursor = new Date(cursor.getTime() - 86_400_000);
  }
  return streak;
}

export function buildWeekSeries(
  days: string[],
  rows: Array<{ day: string; studied: number; correct: number; total: number }>,
  weekdayLabel: (day: string) => string,
): DashboardStats['week'] {
  const map = new Map(rows.map((row) => [row.day, row]));
  return days.map((day) => {
    const row = map.get(day);
    return {
      day,
      label: weekdayLabel(day),
      studied: row?.studied ?? 0,
      correct: row?.correct ?? 0,
      total: row?.total ?? 0,
    };
  });
}
