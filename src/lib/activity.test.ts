import { describe, expect, it } from "vitest";
import type { Drill } from "../types";
import {
  activityLevel,
  calendar,
  longestStreak,
  secondsToday,
} from "./activity";
import { DEFAULT_SETTINGS } from "./gameLogic";

const on = (...at: Date[]): Drill[] =>
  at.map((date) => ({
    id: date.toISOString(),
    at: date,
    preset: "default",
    settings: DEFAULT_SETTINGS,
    duration: 120,
    score: 40,
    answers: [],
    ordered: true,
  }));
const day = (month: number, date: number, hour = 12) =>
  new Date(2026, month - 1, date, hour);

describe("secondsToday", () => {
  it("counts only drills from the same day", () => {
    const drills = on(day(3, 4, 23), day(3, 5, 0), day(3, 5, 9));
    expect(secondsToday(drills, day(3, 5))).toBe(240);
  });
});

describe("longestStreak", () => {
  it("finds the longest run, across months and clock changes", () => {
    expect(longestStreak([])).toBe(0);
    expect(
      longestStreak(
        on(
          day(1, 1),
          day(2, 28),
          day(3, 1, 1),
          day(3, 1, 20),
          day(3, 2),
          day(3, 7),
          day(3, 8),
          day(3, 9),
          day(3, 10),
        ),
      ),
    ).toBe(4);
  });
});

describe("calendar", () => {
  it("ends with this week and adds up each day", () => {
    const now = day(3, 4); // a Wednesday
    const weeks = calendar(on(day(3, 4, 8), day(3, 4, 9), day(2, 22)), now, 2);
    expect(weeks.map((w) => w.length)).toEqual([7, 7]);
    expect(weeks[0][0].date).toEqual(new Date(2026, 1, 22));
    expect(weeks[0][0].drills).toBe(1);
    expect(weeks[1][3]).toMatchObject({
      drills: 2,
      seconds: 240,
      future: false,
    });
    expect(weeks[1].slice(4).every((d) => d.future)).toBe(true);
  });
});

describe("activityLevel", () => {
  it("steps up at half the goal, the goal and twice the goal", () => {
    expect([0, 60, 300, 600, 1200].map((s) => activityLevel(s, 10))).toEqual([
      0, 1, 2, 3, 4,
    ]);
  });
  it("uses five minutes when there is no goal", () => {
    expect(activityLevel(300, 0)).toBe(3);
  });
});
