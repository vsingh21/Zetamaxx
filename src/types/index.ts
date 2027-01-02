export type Operation =
  "addition" | "subtraction" | "multiplication" | "division";

export interface OperationConfig {
  enabled: boolean;
  min1: number;
  max1: number;
  min2: number;
  max2: number;
}

export interface GameSettings {
  duration: number; // seconds
  preset: string; // preset id, or "custom"
  operations: Record<Operation, OperationConfig>;
  focus?: boolean; // give more of the problems this person is slow at
}

/**
 * Settings as a drill stores them. The count of answers that weren't right
 * first time rides along, and is missing from drills that didn't record it.
 */
export type StoredSettings = GameSettings & { missed?: number };

/** A custom drill the user has named and kept. */
export interface SavedDrill {
  name: string;
  settings: GameSettings;
}

export interface Problem {
  operation: Operation;
  operand1: number;
  operand2: number;
  answer: number;
  displayStr: string; // e.g. "12 + 34"
}

export interface Profile {
  id: string;
  username: string;
  created_at: string;
}

export interface GameSession {
  id: string;
  user_id: string;
  started_at: string;
  duration_seconds: number;
  settings: StoredSettings;
  total_correct: number;
  total_attempted: number;
}

export interface DbProblemAttempt {
  id?: string;
  session_id: string;
  user_id: string;
  operation: Operation;
  operand1: number;
  operand2: number;
  correct_answer: number;
  user_answer: number | null; // the first full answer typed
  is_correct: boolean; // whether that first answer was right
  time_taken_ms: number;
  created_at?: string; // when it was answered, so a drill can be replayed in order
}

// Insights

/** One solved problem within a drill. */
export interface Answer {
  operation: Operation;
  operand1: number;
  operand2: number;
  answer: number;
  sec: number;
  missedAs?: number; // what was typed first, if that was wrong
}

/** An answer placed on its drill's timeline. */
export interface TimedAnswer extends Answer {
  index: number;
  start: number; // seconds since the drill began
}

export interface Drill {
  id: string;
  at: Date;
  preset: string;
  settings: GameSettings;
  duration: number; // seconds
  score: number;
  answers: Answer[];
  /** False for older drills, which were saved without their answer order. */
  ordered: boolean;
  /** Answers not right first time. Missing when a drill didn't record them. */
  missed?: number;
}

/** A finished drill that hasn't reached the database yet. */
export interface PendingDrill {
  drill: Drill;
  answerIds: string[]; // kept between tries, so a retry can't store rows twice
}

export interface TrendPoint {
  at: Date;
  value: number;
  average: number | null; // rolling 5-drill average, null for the first 4
  preset: string;
}

export interface Bucket {
  label: string;
  value: number | null; // average, null = no drills
  count: number;
}

export interface OperationSummary {
  operation: Operation;
  count: number;
  pct: number;
  avgSec: number;
  trend: { at: Date; sec: number }[];
}

export interface DrillSummary {
  drills: Drill[];
  /** True when scores are per minute because drill lengths differ. */
  perMinute: boolean;
  problems: number;
  best: number;
  recentCount: number; // drills in the recent average, up to 5
  recentAvg: number;
  previousAvg: number | null; // the five drills before those
  changePct: number | null;
  spread: number | null; // std dev of the last 10, per minute
  firstTryPct: number | null; // right first time, in the last 10 that recorded it
  operations: OperationSummary[];
  byDay: Bucket[];
  byHour: Bucket[];
}

export interface ProblemStat {
  text: string;
  avgSec: number;
  count: number;
}

export interface TimesTableCell {
  a: number;
  b: number;
  avgSec: number | null; // null = no data
  count: number;
}

export interface OperationComparison {
  operation: Operation;
  count: number;
  avgSec: number;
  usualSec: number | null;
}

export interface DrillComparison {
  previousCount: number; // drills behind the usual score, up to 10
  usualScore: number;
  best: number;
}

/** A kind of problem that is slower than others like it. */
export interface WeakSpot {
  id: string;
  label: string;
  example: string;
  count: number;
  avgSec: number;
  usualSec: number; // for all problems of this operation and size
  missedPct: number | null;
}

export interface CalendarDay {
  date: Date;
  drills: number;
  seconds: number;
  future: boolean;
}
