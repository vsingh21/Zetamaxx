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
  showTimerBar: boolean;
  preset: string; // preset id, or "custom"
  operations: Record<Operation, OperationConfig>;
}

export interface Problem {
  operation: Operation;
  operand1: number;
  operand2: number;
  answer: number;
  displayStr: string; // e.g. "12 + 34"
}

export interface ProblemAttempt {
  operation: Operation;
  operand1: number;
  operand2: number;
  correctAnswer: number;
  userAnswer: number | null;
  isCorrect: boolean;
  timeTakenMs: number;
}

export interface GameResult {
  settings: GameSettings;
  attempts: ProblemAttempt[];
  totalCorrect: number;
  totalAttempted: number;
  startedAt: string; // ISO
  durationSeconds: number;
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
  settings: GameSettings;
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
  user_answer: number | null;
  is_correct: boolean;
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
