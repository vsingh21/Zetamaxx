import type {
  Answer,
  Bucket,
  DbProblemAttempt,
  Drill,
  DrillComparison,
  DrillSummary,
  GameSession,
  GameSettings,
  Operation,
  OperationComparison,
  ProblemStat,
  TimedAnswer,
  TimesTableCell,
  TrendPoint,
} from "../types";
import { OPERATIONS, OPERATION_SYMBOLS } from "./gameLogic";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// ── Helpers ──────────────────────────────────────────────────────────────────

export const round1 = (n: number) => Math.round(n * 10) / 10;

export const mean = (values: number[]) =>
  values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : 0;

function stdDev(values: number[]): number {
  const m = mean(values);
  return Math.sqrt(mean(values.map((v) => (v - m) ** 2)));
}

/** Average of each value and up to four before it. */
export const rolling5 = (values: number[]) =>
  values.map((_, i) => mean(values.slice(Math.max(0, i - 4), i + 1)));

export const perMinute = (d: Pick<Drill, "score" | "duration">) =>
  d.duration > 0 ? (d.score / d.duration) * 60 : 0;

export const problemText = (
  p: Pick<Answer, "operation" | "operand1" | "operand2">,
) => `${p.operand1} ${OPERATION_SYMBOLS[p.operation]} ${p.operand2}`;

// ── Loading ──────────────────────────────────────────────────────────────────

/** Joins stored rows into drills, oldest first. */
export function buildDrills(
  sessions: GameSession[],
  attempts: DbProblemAttempt[],
): Drill[] {
  const bySession = new Map<string, DbProblemAttempt[]>();
  for (const a of attempts) {
    const list = bySession.get(a.session_id);
    if (list) list.push(a);
    else bySession.set(a.session_id, [a]);
  }
  return sessions
    .map((s) => {
      const rows = bySession.get(s.id) ?? [];
      const { missed, ...settings } = s.settings ?? {};
      return {
        id: s.id,
        at: new Date(s.started_at),
        preset: settings.preset ?? "custom",
        settings,
        duration: s.duration_seconds,
        score: s.total_correct,
        ordered:
          rows.length < 2 ||
          rows[0].created_at !== rows[rows.length - 1].created_at,
        answers: rows.map((a) => ({
          operation: a.operation,
          operand1: a.operand1,
          operand2: a.operand2,
          answer: a.correct_answer,
          sec: a.time_taken_ms / 1000,
          ...(!a.is_correct &&
            a.user_answer !== null && { missedAs: a.user_answer }),
        })),
        ...(missed !== undefined && { missed }),
      };
    })
    .sort((a, b) => a.at.getTime() - b.at.getTime());
}

/** Equal for drills with the same length, operations, number ranges and mix. */
export function setupKey(
  settings: GameSettings | undefined,
  duration: number,
): string {
  const ops = OPERATIONS.flatMap((op) => {
    const c = settings?.operations?.[op];
    return c?.enabled ? [`${op}:${c.min1}-${c.max1},${c.min2}-${c.max2}`] : [];
  });
  return [duration, ...ops, ...(settings?.focus ? ["focus"] : [])].join("|");
}

/** Drills played with exactly these settings. */
export function drillsLike(drills: Drill[], settings: GameSettings): Drill[] {
  const key = setupKey(settings, settings.duration);
  return drills.filter((d) => setupKey(d.settings, d.duration) === key);
}

/** When each answer came in the best of these drills, to race against. */
export function bestPace(drills: Drill[]): number[] | null {
  const best = drills
    .filter((d) => d.ordered && d.answers.length > 0)
    .reduce<Drill | null>((a, b) => (a && a.score > b.score ? a : b), null);
  return best && timeline(best.answers).map((a) => a.start + a.sec);
}

/** Share of answers right first time, from drills that recorded mistakes. */
export function firstTryPct(drills: Drill[]): number | null {
  const tracked = drills.filter((d) => d.missed !== undefined && d.score > 0);
  if (tracked.length === 0) return null;
  const solved = tracked.reduce((n, d) => n + d.score, 0);
  const missed = tracked.reduce((n, d) => n + (d.missed ?? 0), 0);
  return Math.round(((solved - missed) / solved) * 100);
}

// ── One drill ────────────────────────────────────────────────────────────────

export function timeline(answers: Answer[]): TimedAnswer[] {
  let start = 0;
  return answers.map((a, index) => {
    const timed = { ...a, index, start };
    start += a.sec;
    return timed;
  });
}

/** How a score sits against earlier drills with the same setup. */
export function compareScore(previous: Drill[]): DrillComparison | null {
  if (previous.length === 0) return null;
  const recent = previous.slice(-10);
  return {
    previousCount: recent.length,
    usualScore: round1(mean(recent.map((d) => d.score))),
    best: Math.max(...previous.map((d) => d.score)),
  };
}

const secondsFor = (answers: Answer[], op: Operation) =>
  answers.filter((a) => a.operation === op).map((a) => a.sec);

export function compareOperations(
  answers: Answer[],
  previous: Drill[],
): OperationComparison[] {
  const usual = previous.slice(-10).flatMap((d) => d.answers);
  return OPERATIONS.flatMap((operation) => {
    const now = secondsFor(answers, operation);
    if (now.length === 0) return [];
    const before = secondsFor(usual, operation);
    return [
      {
        operation,
        count: now.length,
        avgSec: round1(mean(now)),
        usualSec: before.length ? round1(mean(before)) : null,
      },
    ];
  });
}

// ── Many drills ──────────────────────────────────────────────────────────────

/** The last `limit` drills, with a rolling average over the full history. */
export function trend(
  drills: Drill[],
  value: (d: Drill) => number,
  limit: number,
): TrendPoint[] {
  const values = drills.map(value);
  const averages = rolling5(values);
  return drills
    .map((d, i) => ({
      at: d.at,
      value: values[i],
      average: i >= 4 ? round1(averages[i]) : null,
      preset: d.preset,
    }))
    .slice(-limit);
}

/** Correct answers, or a per-minute rate when drill lengths are mixed. */
export function scoreOf(summary: Pick<DrillSummary, "perMinute">) {
  return (d: Drill) => (summary.perMinute ? round1(perMinute(d)) : d.score);
}

function hourLabel(hour: number): string {
  if (hour === 0) return "12am";
  if (hour === 12) return "12pm";
  return hour < 12 ? `${hour}am` : `${hour - 12}pm`;
}

export function summarize(
  allDrills: Drill[],
  preset: string | "all",
): DrillSummary | null {
  const drills =
    preset === "all" ? allDrills : allDrills.filter((d) => d.preset === preset);
  if (drills.length === 0) return null;

  // Raw scores can't be compared across drills of different lengths.
  const mixed =
    preset === "all" || new Set(drills.map((d) => d.duration)).size > 1;
  const value = scoreOf({ perMinute: mixed });
  const values = drills.map(value);
  const recent = values.slice(-5);
  const previous = values.slice(-10, -5);
  const recentAvg = mean(recent);
  const previousAvg = previous.length === 5 ? mean(previous) : null;

  const answers = drills.flatMap((d) => d.answers);
  const last30 = drills.slice(-30);

  const bucket = (label: string, inBucket: (d: Drill) => boolean): Bucket => {
    const matching = drills.filter(inBucket);
    return {
      label,
      count: matching.length,
      value: matching.length ? round1(mean(matching.map(value))) : null,
    };
  };

  return {
    drills,
    perMinute: mixed,
    problems: answers.length,
    best: Math.max(...values),
    recentCount: recent.length,
    recentAvg: round1(recentAvg),
    previousAvg: previousAvg === null ? null : round1(previousAvg),
    changePct: previousAvg
      ? round1(((recentAvg - previousAvg) / previousAvg) * 100)
      : null,
    spread:
      drills.length >= 3
        ? round1(stdDev(drills.slice(-10).map(perMinute)))
        : null,
    firstTryPct: firstTryPct(
      drills.filter((d) => d.missed !== undefined).slice(-10),
    ),
    operations: OPERATIONS.flatMap((operation) => {
      const secs = secondsFor(answers, operation);
      if (secs.length === 0) return [];
      return [
        {
          operation,
          count: secs.length,
          pct: Math.round((secs.length / answers.length) * 100),
          avgSec: round1(mean(secs)),
          trend: last30.flatMap((d) => {
            const s = secondsFor(d.answers, operation);
            return s.length ? [{ at: d.at, sec: mean(s) }] : [];
          }),
        },
      ];
    }),
    byDay: DAYS.map((label, i) => bucket(label, (d) => d.at.getDay() === i)),
    byHour: Array.from({ length: 24 }, (_, h) =>
      bucket(hourLabel(h), (d) => d.at.getHours() === h),
    ),
  };
}

function problemTotals(drills: Drill[]) {
  const totals = new Map<string, { count: number; sec: number }>();
  for (const a of drills.flatMap((d) => d.answers)) {
    const key = problemText(a);
    const t = totals.get(key) ?? { count: 0, sec: 0 };
    t.count++;
    t.sec += a.sec;
    totals.set(key, t);
  }
  return totals;
}

/** Problems seen repeatedly that take longer than the average repeat. */
export function slowestRepeats(
  drills: Drill[],
  minCount: number,
): ProblemStat[] {
  const repeats = [...problemTotals(drills)]
    .filter(([, t]) => t.count >= minCount)
    .map(([text, t]) => ({
      text,
      avgSec: round1(t.sec / t.count),
      count: t.count,
    }));
  const average = mean(repeats.map((p) => p.avgSec));
  return repeats
    .filter((p) => p.avgSec > average)
    .sort((a, b) => b.avgSec - a.avgSec || b.count - a.count)
    .slice(0, 15);
}

/** Half of the 2–12 table: 7 × 8 and 8 × 7 count as the same fact. */
export function timesTable(drills: Drill[]): TimesTableCell[] {
  const totals = problemTotals(drills);
  const cells: TimesTableCell[] = [];
  for (let a = 2; a <= 12; a++) {
    for (let b = 2; b <= a; b++) {
      const keys = new Set([`${a} × ${b}`, `${b} × ${a}`]);
      const found = [...keys].flatMap((k) => totals.get(k) ?? []);
      const count = found.reduce((n, t) => n + t.count, 0);
      const sec = found.reduce((n, t) => n + t.sec, 0);
      cells.push({ a, b, count, avgSec: count ? round1(sec / count) : null });
    }
  }
  return cells;
}

/** Days in a row with a drill. Not having played yet today doesn't break it. */
export function currentStreak(drills: Drill[], now: Date): number {
  const days = new Set(drills.map((d) => d.at.toDateString()));
  const day = new Date(now);
  if (!days.has(day.toDateString())) day.setDate(day.getDate() - 1);
  let streak = 0;
  while (days.has(day.toDateString())) {
    streak++;
    day.setDate(day.getDate() - 1);
  }
  return streak;
}
