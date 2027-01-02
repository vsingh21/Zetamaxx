import type { CalendarDay, Drill } from "../types";

// Mirrored by ios/Zetamaxx/Core/Activity.swift.

export const GOALS = [0, 2, 5, 10, 15, 20, 30]; // minutes a day, 0 = no goal
export const DEFAULT_GOAL = 5;

const dayKey = (d: Date) => d.toDateString();

function daysAfter(d: Date, days: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days);
}

/** Seconds spent in drills on the same day as `now`. */
export const secondsToday = (drills: Drill[], now: Date) =>
  drills
    .filter((d) => dayKey(d.at) === dayKey(now))
    .reduce((sum, d) => sum + d.duration, 0);

/** The most days in a row with a drill. */
export function longestStreak(drills: Drill[]): number {
  const days = new Set(drills.map((d) => dayKey(d.at)));
  let longest = 0;
  for (const key of days) {
    const day = new Date(key);
    if (days.has(dayKey(daysAfter(day, -1)))) continue; // not where one starts
    let length = 1;
    while (days.has(dayKey(daysAfter(day, length)))) length++;
    longest = Math.max(longest, length);
  }
  return longest;
}

/** Whole weeks, Sunday first, ending with this one. */
export function calendar(
  drills: Drill[],
  now: Date,
  weeks: number,
): CalendarDay[][] {
  const totals = new Map<string, { drills: number; seconds: number }>();
  for (const d of drills) {
    const t = totals.get(dayKey(d.at)) ?? { drills: 0, seconds: 0 };
    t.drills++;
    t.seconds += d.duration;
    totals.set(dayKey(d.at), t);
  }
  const start = daysAfter(now, -now.getDay() - 7 * (weeks - 1));
  return Array.from({ length: weeks }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => {
      const date = daysAfter(start, week * 7 + day);
      return {
        date,
        ...(totals.get(dayKey(date)) ?? { drills: 0, seconds: 0 }),
        future: date > now,
      };
    }),
  );
}

/** 0 for no practice, then 1–4, where 3 and up have met the goal. */
export function activityLevel(seconds: number, goal: number): number {
  const share = seconds / ((goal || DEFAULT_GOAL) * 60);
  if (share === 0) return 0;
  return share < 0.5 ? 1 : share < 1 ? 2 : share < 2 ? 3 : 4;
}
