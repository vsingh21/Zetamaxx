import type { GameSettings, Operation, Problem } from "../types";

export const DEFAULT_SETTINGS: GameSettings = {
  duration: 120,
  preset: "default",
  operations: {
    addition: { enabled: true, min1: 2, max1: 100, min2: 2, max2: 100 },
    subtraction: { enabled: true, min1: 2, max1: 100, min2: 2, max2: 100 },
    multiplication: { enabled: true, min1: 2, max1: 12, min2: 2, max2: 100 },
    division: { enabled: true, min1: 2, max1: 12, min2: 2, max2: 100 },
  },
};

export interface Preset {
  id: string;
  label: string;
  description: string;
  settings: GameSettings;
}

export const PRESETS: Preset[] = [
  {
    id: "default",
    label: "Default",
    description:
      "All four operations, balanced ranges, 2 min (Zetamac Default)",
    settings: DEFAULT_SETTINGS,
  },
  {
    id: "easy",
    label: "Basics",
    description: "Addition & subtraction only, numbers up to 20, 1 min",
    settings: {
      duration: 60,
      preset: "easy",
      operations: {
        addition: { enabled: true, min1: 1, max1: 20, min2: 1, max2: 20 },
        subtraction: { enabled: true, min1: 1, max1: 20, min2: 1, max2: 20 },
        multiplication: {
          enabled: false,
          min1: 2,
          max1: 10,
          min2: 2,
          max2: 10,
        },
        division: { enabled: false, min1: 2, max1: 10, min2: 2, max2: 10 },
      },
    },
  },
  {
    id: "hard",
    label: "Large Numbers",
    description: "All operations, large numbers, survive 1 minute",
    settings: {
      duration: 60,
      preset: "hard",
      operations: {
        addition: { enabled: true, min1: 10, max1: 999, min2: 10, max2: 999 },
        subtraction: {
          enabled: true,
          min1: 10,
          max1: 999,
          min2: 10,
          max2: 999,
        },
        multiplication: { enabled: true, min1: 2, max1: 25, min2: 2, max2: 25 },
        division: { enabled: true, min1: 2, max1: 25, min2: 2, max2: 25 },
      },
    },
  },
  {
    id: "times_tables",
    label: "Tables Drill",
    description: "Multiplication & division, 1–12 tables only, 2 min",
    settings: {
      duration: 120,
      preset: "times_tables",
      operations: {
        addition: { enabled: false, min1: 2, max1: 12, min2: 2, max2: 12 },
        subtraction: { enabled: false, min1: 2, max1: 12, min2: 2, max2: 12 },
        multiplication: { enabled: true, min1: 2, max1: 12, min2: 2, max2: 12 },
        division: { enabled: true, min1: 2, max1: 12, min2: 2, max2: 12 },
      },
    },
  },
  {
    id: "speed",
    label: "Blitz",
    description: "All operations, 30 second all-out sprint",
    settings: {
      duration: 30,
      preset: "speed",
      operations: {
        addition: { enabled: true, min1: 2, max1: 50, min2: 2, max2: 50 },
        subtraction: { enabled: true, min1: 2, max1: 50, min2: 2, max2: 50 },
        multiplication: { enabled: true, min1: 2, max1: 12, min2: 2, max2: 12 },
        division: { enabled: true, min1: 2, max1: 12, min2: 2, max2: 12 },
      },
    },
  },
  {
    id: "focus",
    label: "Weak Spots",
    description: "The default drill, with more of what you're slow at",
    settings: { ...DEFAULT_SETTINGS, preset: "focus", focus: true },
  },
];

export const DURATIONS = [30, 60, 90, 120, 180, 300]; // seconds

export const OPERATIONS: Operation[] = [
  "addition",
  "subtraction",
  "multiplication",
  "division",
];

/** Symbols for the operations a drill includes, e.g. "+ − ×" */
export const operationSymbols = (s: GameSettings) =>
  OPERATIONS.filter((op) => s.operations[op].enabled)
    .map((op) => OPERATION_SYMBOLS[op])
    .join(" ");

export function presetLabel(id: string): string {
  return PRESETS.find((p) => p.id === id)?.label ?? "Custom";
}

/** The preset these settings match exactly, or "custom". */
export function resolvePreset(s: GameSettings): string {
  const match = PRESETS.find(
    (p) =>
      p.settings.duration === s.duration &&
      !p.settings.focus === !s.focus &&
      OPERATIONS.every((op) => {
        const a = p.settings.operations[op];
        const b = s.operations[op];
        return (
          a.enabled === b.enabled &&
          a.min1 === b.min1 &&
          a.max1 === b.max1 &&
          a.min2 === b.min2 &&
          a.max2 === b.max2
        );
      }),
  );
  return match?.id ?? "custom";
}

/** Ranges can be typed in either order. */
function randInt(from: number, to: number): number {
  const min = Math.min(from, to);
  const max = Math.max(from, to);
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export const OPERATION_SYMBOLS: Record<Operation, string> = {
  addition: "+",
  subtraction: "−",
  multiplication: "×",
  division: "÷",
};

export function generateProblem(settings: GameSettings): Problem {
  const enabledOps = OPERATIONS.filter((op) => settings.operations[op].enabled);
  if (enabledOps.length === 0) throw new Error("No operations enabled");
  return problemFor(enabledOps[randInt(0, enabledOps.length - 1)], settings);
}

export function problemFor(
  operation: Operation,
  settings: GameSettings,
): Problem {
  const cfg = settings.operations[operation];

  if (operation === "addition") {
    const a = randInt(cfg.min1, cfg.max1);
    const b = randInt(cfg.min2, cfg.max2);
    return {
      operation,
      operand1: a,
      operand2: b,
      answer: a + b,
      displayStr: `${a} + ${b}`,
    };
  }

  if (operation === "subtraction") {
    // Use addition ranges, ask a+b - b (answer is always a)
    const a = randInt(cfg.min1, cfg.max1);
    const b = randInt(cfg.min2, cfg.max2);
    const sum = a + b;
    return {
      operation,
      operand1: sum,
      operand2: b,
      answer: a,
      displayStr: `${sum} ${OPERATION_SYMBOLS.subtraction} ${b}`,
    };
  }

  if (operation === "multiplication") {
    const a = randInt(cfg.min1, cfg.max1);
    const b = randInt(cfg.min2, cfg.max2);
    return {
      operation,
      operand1: a,
      operand2: b,
      answer: a * b,
      displayStr: `${a} ${OPERATION_SYMBOLS.multiplication} ${b}`,
    };
  }

  // division: divisor drawn from min1/max1, quotient drawn from min2/max2
  // mirrors multiplication: e.g. default (2–12) × (2–100) → 6 × 84 = 504 → 504 ÷ 6 = 84
  const a = randInt(cfg.min1, cfg.max1);
  const b = randInt(cfg.min2, cfg.max2);
  const product = a * b;
  return {
    operation,
    operand1: product,
    operand2: a,
    answer: b,
    displayStr: `${product} ${OPERATION_SYMBOLS.division} ${a}`,
  };
}

export function operationLabel(op: Operation): string {
  const labels: Record<Operation, string> = {
    addition: "Addition",
    subtraction: "Subtraction",
    multiplication: "Multiplication",
    division: "Division",
  };
  return labels[op];
}
