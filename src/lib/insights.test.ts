import { describe, expect, it } from "vitest";
import type { Answer, DbProblemAttempt, Drill, GameSession } from "../types";
import { DEFAULT_SETTINGS, PRESETS } from "./gameLogic";
import {
  bestPace,
  buildDrills,
  compareOperations,
  compareScore,
  currentStreak,
  firstTryPct,
  setupKey,
  slowestRepeats,
  summarize,
  timeline,
  timesTable,
  trend,
} from "./insights";

const mult = (operand1: number, operand2: number, sec: number): Answer => ({
  operation: "multiplication",
  operand1,
  operand2,
  answer: operand1 * operand2,
  sec,
});

function drill(over: Partial<Drill> = {}): Drill {
  return {
    id: "d",
    at: new Date(2026, 0, 10, 18),
    preset: "default",
    settings: DEFAULT_SETTINGS,
    duration: 120,
    score: 40,
    answers: [],
    ordered: true,
    ...over,
  };
}

const scores = (...values: number[]) =>
  values.map((score, i) =>
    drill({ id: `d${i}`, score, at: new Date(2026, 0, i + 1, 18) }),
  );

describe("buildDrills", () => {
  const session = (id: string, started_at: string): GameSession => ({
    id,
    user_id: "u",
    started_at,
    duration_seconds: 120,
    settings: DEFAULT_SETTINGS,
    total_correct: 2,
    total_attempted: 2,
  });
  const attempt = (
    session_id: string,
    operand1: number,
    created_at: string,
  ): DbProblemAttempt => ({
    session_id,
    user_id: "u",
    operation: "addition",
    operand1,
    operand2: 1,
    correct_answer: operand1 + 1,
    user_answer: operand1 + 1,
    is_correct: true,
    time_taken_ms: 1500,
    created_at,
  });

  it("sorts drills by date and attaches their own answers in order", () => {
    const drills = buildDrills(
      [
        session("late", "2026-01-02T10:00:00Z"),
        session("early", "2026-01-01T10:00:00Z"),
      ],
      [
        attempt("late", 5, "2026-01-02T10:00:01Z"),
        attempt("early", 7, "2026-01-01T10:00:01Z"),
        attempt("late", 6, "2026-01-02T10:00:03Z"),
      ],
    );
    expect(drills.map((d) => d.id)).toEqual(["early", "late"]);
    expect(drills[1].answers.map((a) => a.operand1)).toEqual([5, 6]);
    expect(drills[1].answers[0].sec).toBe(1.5);
    expect(drills[1].ordered).toBe(true);
  });

  it("flags older drills whose answers all share one timestamp", () => {
    const at = "2026-01-01T10:02:00Z";
    const [d] = buildDrills(
      [session("a", "2026-01-01T10:00:00Z")],
      [attempt("a", 1, at), attempt("a", 2, at)],
    );
    expect(d.ordered).toBe(false);
  });
});

describe("setupKey", () => {
  const blitz = PRESETS.find((p) => p.id === "speed")!.settings;

  it("ignores the preset name but not duration or number ranges", () => {
    const key = setupKey(blitz, 30);
    expect(setupKey({ ...blitz, preset: "custom" }, 30)).toBe(key);
    expect(setupKey(blitz, 60)).not.toBe(key);
    expect(setupKey(DEFAULT_SETTINGS, 30)).not.toBe(key);
  });
});

describe("timeline", () => {
  it("starts each answer when the one before it ended", () => {
    const timed = timeline([mult(2, 2, 1.5), mult(2, 3, 2), mult(2, 4, 1)]);
    expect(timed.map((a) => a.start)).toEqual([0, 1.5, 3.5]);
  });
});

describe("compareScore", () => {
  it("has nothing to compare a first drill with", () => {
    expect(compareScore([])).toBeNull();
  });

  it("averages the last 10 but takes the best from all of them", () => {
    const past = scores(90, ...Array(10).fill(40));
    expect(compareScore(past)).toEqual({
      previousCount: 10,
      usualScore: 40,
      best: 90,
    });
  });
});

describe("compareOperations", () => {
  it("lists only operations that came up, with their usual time", () => {
    const past = [drill({ answers: [mult(3, 3, 4), mult(3, 4, 2)] })];
    expect(compareOperations([mult(2, 2, 1)], past)).toEqual([
      { operation: "multiplication", count: 1, avgSec: 1, usualSec: 3 },
    ]);
    expect(compareOperations([mult(2, 2, 1)], [])[0].usualSec).toBeNull();
  });
});

describe("trend", () => {
  it("averages over drills that fall outside the visible window", () => {
    const points = trend(scores(10, 20, 30, 40, 50, 60), (d) => d.score, 2);
    expect(points.map((p) => p.average)).toEqual([30, 40]);
  });

  it("has no average until there are five drills", () => {
    const points = trend(scores(10, 20, 30, 40, 50), (d) => d.score, 30);
    expect(points.map((p) => p.average)).toEqual([null, null, null, null, 30]);
  });
});

describe("summarize", () => {
  it("compares the last five drills with the five before", () => {
    const s = summarize(
      scores(...Array(5).fill(40), ...Array(5).fill(50)),
      "default",
    )!;
    expect(s.recentAvg).toBe(50);
    expect(s.previousAvg).toBe(40);
    expect(s.changePct).toBe(25);
    expect(s.perMinute).toBe(false);
  });

  it("gives no comparison without two full sets of five", () => {
    const s = summarize(scores(40, 41, 42, 43, 44, 45), "default")!;
    expect(s.changePct).toBeNull();
  });

  it("uses a per-minute rate when drill lengths differ", () => {
    const custom = [
      drill({ preset: "custom", duration: 60, score: 30 }),
      drill({ preset: "custom", duration: 120, score: 40 }),
    ];
    const s = summarize(custom, "custom")!;
    expect(s.perMinute).toBe(true);
    expect(s.best).toBe(30);
    expect(s.recentAvg).toBe(25);
  });

  it("returns null for a preset that hasn't been played", () => {
    expect(summarize(scores(40), "speed")).toBeNull();
  });
});

describe("practice lists", () => {
  it("counts both orders of a multiplication as one fact", () => {
    const cells = timesTable([
      drill({ answers: [mult(7, 8, 2), mult(8, 7, 4), mult(3, 3, 1)] }),
    ]);
    expect(cells).toHaveLength(66);
    expect(cells.find((c) => c.a === 8 && c.b === 7)).toMatchObject({
      avgSec: 3,
      count: 2,
    });
    expect(cells.find((c) => c.a === 3 && c.b === 3)).toMatchObject({
      avgSec: 1,
      count: 1,
    });
  });

  it("lists repeats slower than the average repeat", () => {
    const answers = [
      mult(7, 8, 6),
      mult(7, 8, 6),
      mult(2, 2, 1),
      mult(2, 2, 1),
      mult(9, 9, 20),
    ];
    expect(slowestRepeats([drill({ answers })], 2)).toEqual([
      { text: "7 × 8", avgSec: 6, count: 2 },
    ]);
  });
});

describe("currentStreak", () => {
  const drills = scores(1, 1, 1); // Jan 1–3

  it("counts back from today, or yesterday if today isn't played yet", () => {
    expect(currentStreak(drills, new Date(2026, 0, 3, 23))).toBe(3);
    expect(currentStreak(drills, new Date(2026, 0, 4, 9))).toBe(3);
  });

  it("ends after a missed day", () => {
    expect(currentStreak(drills, new Date(2026, 0, 5, 9))).toBe(0);
  });
});

describe("mistakes", () => {
  it("are read from the stored rows, and are unknown for older drills", () => {
    const session = {
      id: "s",
      user_id: "u",
      started_at: "2026-01-01T10:00:00Z",
      duration_seconds: 120,
      total_correct: 2,
      total_attempted: 2,
    };
    const row = {
      session_id: "s",
      user_id: "u",
      operation: "addition" as const,
      operand1: 5,
      operand2: 6,
      correct_answer: 11,
      time_taken_ms: 1500,
    };
    const [tracked] = buildDrills(
      [{ ...session, settings: { ...DEFAULT_SETTINGS, missed: 1 } }],
      [
        { ...row, user_answer: 12, is_correct: false },
        { ...row, user_answer: 11, is_correct: true },
      ],
    );
    expect(tracked.missed).toBe(1);
    expect(tracked.answers.map((a) => a.missedAs)).toEqual([12, undefined]);
    expect(tracked.settings).toEqual(DEFAULT_SETTINGS);

    const [older] = buildDrills(
      [{ ...session, settings: DEFAULT_SETTINGS }],
      [],
    );
    expect(older.missed).toBeUndefined();
  });

  it("only count drills that recorded them", () => {
    expect(firstTryPct([drill()])).toBeNull();
    expect(
      firstTryPct([
        drill(),
        drill({ score: 30, missed: 3 }),
        drill({ score: 10, missed: 1 }),
      ]),
    ).toBe(90);
  });
});

describe("bestPace", () => {
  it("gives the finishing time of each answer in the best drill", () => {
    const run = (score: number, ...secs: number[]) =>
      drill({ score, answers: secs.map((sec) => mult(2, 3, sec)) });
    expect(bestPace([run(1, 9), run(3, 1, 2, 3), run(2, 4, 4)])).toEqual([
      1, 3, 6,
    ]);
  });

  it("skips drills whose order wasn't kept", () => {
    expect(
      bestPace([drill({ answers: [mult(2, 3, 1)], ordered: false })]),
    ).toBe(null);
  });
});
