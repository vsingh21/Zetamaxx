import { describe, expect, it } from "vitest";
import type { Answer, Drill, GameSettings, Operation } from "../types";
import { DEFAULT_SETTINGS, PRESETS } from "./gameLogic";
import { problemSource, skillOf, slownessModel, weakSpots } from "./skills";

function answer(
  operation: Operation,
  operand1: number,
  operand2: number,
  sec = 2,
  missedAs?: number,
): Answer {
  const solve = {
    addition: operand1 + operand2,
    subtraction: operand1 - operand2,
    multiplication: operand1 * operand2,
    division: operand1 / operand2,
  }[operation];
  return {
    operation,
    operand1,
    operand2,
    answer: solve,
    sec,
    ...(missedAs !== undefined && { missedAs }),
  };
}

const drill = (answers: Answer[], missed?: number): Drill => ({
  id: "d",
  at: new Date(2026, 0, 1),
  preset: "default",
  settings: DEFAULT_SETTINGS,
  duration: 120,
  score: answers.length,
  answers,
  ordered: true,
  missed,
});

const times = <T>(n: number, value: T) => Array<T>(n).fill(value);

describe("skillOf", () => {
  const label = (op: Operation, a: number, b: number) =>
    skillOf(answer(op, a, b)).label;

  it("tells carrying and borrowing apart from sums without", () => {
    expect(label("addition", 27, 15)).toBe("Addition with carrying");
    expect(label("addition", 21, 15)).toBe("Addition without carrying");
    expect(label("addition", 95, 5)).toBe("Addition with carrying");
    expect(label("subtraction", 42, 15)).toBe("Subtraction with borrowing");
    expect(label("subtraction", 47, 15)).toBe("Subtraction without borrowing");
    expect(label("addition", 640, 15)).toBe("Large addition without carrying");
  });

  it("names the table a multiplication or division belongs to", () => {
    expect(label("multiplication", 7, 8)).toBe("7 times table");
    expect(label("multiplication", 8, 7)).toBe("7 times table");
    expect(label("multiplication", 7, 84)).toBe("Bigger numbers × 7");
    expect(label("multiplication", 84, 7)).toBe("Bigger numbers × 7");
    expect(label("multiplication", 14, 18)).toBe(
      "Two numbers over 12 multiplied",
    );
    expect(label("division", 56, 7)).toBe("Division by 7");
    expect(label("division", 588, 7)).toBe("Bigger numbers ÷ 7");
    expect(label("division", 60, 15)).toBe("Division by 13 or more");
  });
});

describe("slownessModel", () => {
  const history = [
    drill([
      ...times(20, answer("multiplication", 3, 4, 1)),
      ...times(20, answer("multiplication", 7, 8, 3)),
    ]),
  ];

  it("is 1 when nothing is known", () => {
    expect(slownessModel([])(answer("addition", 1, 2))).toBe(1);
    expect(slownessModel(history)(answer("addition", 1, 2))).toBe(1);
  });

  it("compares a problem with others of its kind, in either order", () => {
    const slowness = slownessModel(history);
    expect(slowness(answer("multiplication", 7, 8))).toBeGreaterThan(1.3);
    expect(slowness(answer("multiplication", 8, 7))).toBe(
      slowness(answer("multiplication", 7, 8)),
    );
    expect(slowness(answer("multiplication", 3, 4))).toBeLessThan(0.7);
  });

  it("carries over to unseen problems of the same skill", () => {
    const slowness = slownessModel(history);
    expect(slowness(answer("multiplication", 7, 9))).toBeGreaterThan(1.2);
  });

  it("treats a wrong first answer as slower", () => {
    const slowness = slownessModel([
      drill([
        ...times(10, answer("multiplication", 6, 7, 2, 43)),
        ...times(10, answer("multiplication", 3, 4, 2)),
      ]),
    ]);
    expect(slowness(answer("multiplication", 6, 7))).toBeGreaterThan(
      slowness(answer("multiplication", 3, 4)),
    );
  });

  it("isn't swayed by one long pause", () => {
    const quick = times(30, answer("multiplication", 3, 4, 1));
    const slowness = slownessModel([
      drill([...quick, answer("multiplication", 5, 9, 90)]),
    ]);
    expect(slowness(answer("multiplication", 5, 9))).toBeLessThan(5);
  });
});

describe("problemSource", () => {
  const tables = PRESETS.find((p) => p.id === "times_tables")!.settings;
  const focused: GameSettings = { ...tables, focus: true };
  const history = [
    drill(
      [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].flatMap((a) =>
        times(10, answer("multiplication", a, 12, a === 7 ? 6 : 2)),
      ),
    ),
  ];
  const share = (settings: GameSettings) => {
    const next = problemSource(settings, history);
    const dealt = Array.from({ length: 4000 }, next).filter(
      (p) => p.operation === "multiplication",
    );
    const sevens = dealt.filter((p) => Math.min(p.operand1, p.operand2) === 7);
    return { sevens: sevens.length / dealt.length, mult: dealt.length / 4000 };
  };

  it("deals more of what is slow, without changing the operations", () => {
    const even = share(tables);
    const weighted = share(focused);
    expect(weighted.sevens).toBeGreaterThan(even.sevens * 2);
    expect(weighted.sevens).toBeLessThan(0.7);
    expect(weighted.mult).toBeGreaterThan(0.45);
    expect(weighted.mult).toBeLessThan(0.55);
  });

  it("doesn't repeat one of the last three problems", () => {
    const next = problemSource(focused, history);
    const dealt = Array.from({ length: 500 }, next).map((p) => p.displayStr);
    dealt.forEach((text, i) =>
      expect(dealt.slice(Math.max(0, i - 3), i)).not.toContain(text),
    );
  });

  it("still works when the ranges only allow one problem", () => {
    const one = { enabled: true, min1: 3, max1: 3, min2: 4, max2: 4 };
    const off = { ...one, enabled: false };
    const next = problemSource(
      {
        duration: 30,
        preset: "custom",
        focus: true,
        operations: {
          addition: one,
          subtraction: off,
          multiplication: off,
          division: off,
        },
      },
      history,
    );
    expect([next(), next()].map((p) => p.answer)).toEqual([7, 7]);
  });
});

describe("weakSpots", () => {
  it("lists slow kinds of problem, with their mistakes", () => {
    const spots = weakSpots([
      drill(
        [
          ...times(9, answer("multiplication", 7, 8, 4)),
          answer("multiplication", 7, 9, 5, 64),
          ...times(30, answer("multiplication", 3, 4, 2)),
          ...times(4, answer("multiplication", 6, 6, 9)), // too few to judge
        ],
        1,
      ),
    ]);
    expect(spots.map((s) => s.label)).toEqual(["7 times table"]);
    expect(spots[0]).toMatchObject({
      example: "7 × 9",
      count: 10,
      avgSec: 4.1,
      missedPct: 10,
    });
  });

  it("leaves mistakes out when they weren't recorded", () => {
    const spots = weakSpots([
      drill([
        ...times(5, answer("addition", 27, 15, 4)),
        ...times(5, answer("addition", 21, 15, 2)),
      ]),
    ]);
    expect(spots[0]).toMatchObject({
      label: "Addition with carrying",
      usualSec: 3,
      missedPct: null,
    });
  });

  it("has nothing to say without drills", () => {
    expect(weakSpots([])).toEqual([]);
  });
});
