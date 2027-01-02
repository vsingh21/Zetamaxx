import type { Answer, Drill, GameSettings, Problem, WeakSpot } from "../types";
import { OPERATION_SYMBOLS, generateProblem, problemFor } from "./gameLogic";
import { mean, problemText, round1 } from "./insights";

// Mirrored by ios/Zetamaxx/Core/Skills.swift.

type Sum = Pick<Answer, "operation" | "operand1" | "operand2" | "answer">;

export interface Skill {
  id: string;
  label: string;
  /** Problems of the same operation and size, which this is compared with. */
  group: string;
}

/** Whether adding these carries from any column into the next. */
function carries(a: number, b: number): boolean {
  while (a > 0 && b > 0) {
    if ((a % 10) + (b % 10) > 9) return true;
    a = Math.floor(a / 10);
    b = Math.floor(b / 10);
  }
  return false;
}

/** The one thing that makes a problem easy or hard, as far as we can tell. */
export function skillOf(p: Sum): Skill {
  if (p.operation === "addition" || p.operation === "subtraction") {
    const adding = p.operation === "addition";
    // A subtraction borrows exactly where adding it back would carry.
    const first = adding ? p.operand1 : p.answer;
    const large = Math.max(first, p.operand2) > 100;
    const carry = carries(first, p.operand2);
    const name = `${large ? "Large " : ""}${adding ? "addition" : "subtraction"}`;
    const group = `${p.operation}${large ? ":large" : ""}`;
    return {
      id: `${group}:${carry ? "carry" : "plain"}`,
      label: `${name[0].toUpperCase()}${name.slice(1)} ${carry ? "with" : "without"} ${adding ? "carrying" : "borrowing"}`,
      group,
    };
  }

  const multiplying = p.operation === "multiplication";
  const a = multiplying ? p.operand1 : p.operand2;
  const b = multiplying ? p.operand2 : p.answer;
  const large = Math.max(a, b) > 12;
  const group = `${p.operation}${large ? ":large" : ""}`;
  // 7 × 8 and 8 × 7 are the same fact, but 56 ÷ 7 and 56 ÷ 8 aren't.
  const by = multiplying ? Math.min(a, b) : a;
  if (by > 12)
    return {
      id: `${group}:13+`,
      label: multiplying
        ? "Two numbers over 12 multiplied"
        : "Division by 13 or more",
      group,
    };
  const label = large
    ? `Bigger numbers ${OPERATION_SYMBOLS[p.operation]} ${by}`
    : multiplying
      ? `${by} times table`
      : `Division by ${by}`;
  return { id: `${group}:${by}`, label, group };
}

/** The same for 7 × 8 and 8 × 7. */
const factKey = (p: Sum) =>
  p.operation === "multiplication" && p.operand1 > p.operand2
    ? problemText({ ...p, operand1: p.operand2, operand2: p.operand1 })
    : problemText(p);

// ── What is known about someone's speed ──────────────────────────────────────

interface Tally {
  count: number;
  sec: number;
}

const RECENT_DRILLS = 100;
/** A wrong first answer counts as this much slower. */
const MISS_COST = 1.5;
/** One long pause shouldn't make a fact look hard. */
const LONGEST = 3; // times the group's average

function add(tallies: Map<string, Tally>, key: string, sec: number) {
  const t = tallies.get(key);
  if (t) {
    t.count++;
    t.sec += sec;
  } else tallies.set(key, { count: 1, sec });
}

/** Averages `t`, leaning on `expected` until there are enough answers. */
const estimate = (t: Tally | undefined, expected: number, trust: number) =>
  ((t?.sec ?? 0) + expected * trust) / ((t?.count ?? 0) + trust);

/**
 * How slow someone is at a problem, as a multiple of their own average for
 * that operation and size. 1 when nothing is known.
 */
export function slownessModel(drills: Drill[]): (p: Sum) => number {
  const answers = drills.slice(-RECENT_DRILLS).flatMap((d) => d.answers);
  const raw = new Map<string, Tally>();
  for (const a of answers) add(raw, skillOf(a).group, a.sec);

  const groups = new Map<string, Tally>();
  const skills = new Map<string, Tally>();
  const facts = new Map<string, Tally>();
  for (const a of answers) {
    const skill = skillOf(a);
    const { sec: total, count } = raw.get(skill.group)!;
    const sec =
      Math.min(a.sec, (total / count) * LONGEST) *
      (a.missedAs === undefined ? 1 : MISS_COST);
    add(groups, skill.group, sec);
    add(skills, skill.id, sec);
    add(facts, factKey(a), sec);
  }

  return (p) => {
    const skill = skillOf(p);
    const group = groups.get(skill.group);
    if (!group || group.sec === 0) return 1;
    const usual = group.sec / group.count;
    const forSkill = estimate(skills.get(skill.id), usual, 5);
    return estimate(facts.get(factKey(p)), forSkill, 2) / usual;
  };
}

// ── Choosing problems ────────────────────────────────────────────────────────

const CANDIDATES = 12;
const NO_REPEAT = 3; // problems before one can come back

/**
 * Deals a drill's problems. A focused drill keeps the same balance of
 * operations, and within each one favours what has been slow or missed.
 */
export function problemSource(
  settings: GameSettings,
  drills: Drill[],
  random: () => number = Math.random,
): () => Problem {
  if (!settings.focus) return () => generateProblem(settings);

  const slowness = slownessModel(drills);
  const recent: string[] = [];
  return () => {
    const first = generateProblem(settings);
    const drawn = [first];
    while (drawn.length < CANDIDATES)
      drawn.push(problemFor(first.operation, settings));
    const fresh = drawn.filter((p) => !recent.includes(factKey(p)));
    const choices = fresh.length > 0 ? fresh : drawn;

    // Cubed, so something 1.5 times slower comes up over 3 times as often
    const weights = choices.map(
      (p) => Math.min(3, Math.max(0.3, slowness(p))) ** 3,
    );
    let left = random() * weights.reduce((sum, w) => sum + w, 0);
    const picked =
      choices.find((_, i) => (left -= weights[i]) < 0) ?? choices[0];

    recent.push(factKey(picked));
    if (recent.length > NO_REPEAT) recent.shift();
    return picked;
  };
}

// ── Explaining it ────────────────────────────────────────────────────────────

/** Kinds of problem slower than the usual for their operation, worst first. */
export function weakSpots(drills: Drill[], limit = 6): WeakSpot[] {
  const recent = drills.slice(-RECENT_DRILLS);
  const groups = new Map<string, number[]>();
  const skills = new Map<
    string,
    { skill: Skill; answers: Answer[]; tracked: number; missed: number }
  >();
  for (const drill of recent) {
    for (const a of drill.answers) {
      const skill = skillOf(a);
      const times = groups.get(skill.group);
      if (times) times.push(a.sec);
      else groups.set(skill.group, [a.sec]);
      const s = skills.get(skill.id) ?? {
        skill,
        answers: [],
        tracked: 0,
        missed: 0,
      };
      s.answers.push(a);
      if (drill.missed !== undefined) s.tracked++;
      if (a.missedAs !== undefined) s.missed++;
      skills.set(skill.id, s);
    }
  }

  return (
    [...skills.values()]
      .filter((s) => s.answers.length >= 5)
      .map(({ skill, answers, tracked, missed }) => {
        const usual = mean(groups.get(skill.group)!);
        const avg = mean(answers.map((a) => Math.min(a.sec, usual * LONGEST)));
        const slowest = answers.reduce((a, b) => (b.sec > a.sec ? b : a));
        const spot = {
          id: skill.id,
          label: skill.label,
          example: problemText(slowest),
          count: answers.length,
          avgSec: round1(avg),
          usualSec: round1(usual),
          missedPct: tracked ? Math.round((missed / tracked) * 100) : null,
        };
        return { spot, ratio: avg / usual };
      })
      // Far enough apart to show once both are rounded
      .filter((s) => s.ratio > 1.05 && s.spot.avgSec > s.spot.usualSec)
      .sort((a, b) => b.ratio - a.ratio)
      .slice(0, limit)
      .map((s) => s.spot)
  );
}
