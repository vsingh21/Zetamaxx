import { usePreferences } from "../../hooks/usePreferences";
import { GOALS, secondsToday } from "../../lib/activity";
import { formatMinutes } from "../../lib/format";
import { currentStreak } from "../../lib/insights";
import type { Drill } from "../../types";

interface Props {
  drills: Drill[];
  now: Date;
}

/** Practice done today against the goal, which can be changed in place. */
export default function DailyGoal({ drills, now }: Props) {
  const { goal, setGoal } = usePreferences();
  const seconds = secondsToday(drills, now);
  const streak = currentStreak(drills, now);
  const met = goal > 0 && seconds >= goal * 60;

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-muted">
      {goal > 0 && (
        <span
          role="progressbar"
          aria-label="Today's practice"
          aria-valuemin={0}
          aria-valuemax={goal}
          aria-valuenow={Math.min(goal, seconds / 60)}
          aria-valuetext={`${formatMinutes(seconds)} of ${goal} minutes`}
          className="block h-2 w-28 overflow-hidden rounded-full bg-field"
        >
          <span
            className="block h-full rounded-full"
            style={{
              width: `${Math.min(100, (seconds / (goal * 60)) * 100)}%`,
              background: met ? "var(--line)" : "var(--mark)",
            }}
          />
        </span>
      )}
      <span>
        <b className="font-semibold text-ink">{formatMinutes(seconds)}</b>
        {goal > 0 ? " of " : " min, "}
        <select
          className="select !px-1 !py-0.5"
          aria-label="Daily goal"
          value={goal}
          onChange={(e) => setGoal(Number(e.target.value))}
        >
          {GOALS.map((minutes) => (
            <option key={minutes} value={minutes}>
              {minutes ? `${minutes} min` : "no goal"}
            </option>
          ))}
        </select>{" "}
        today{met && ", goal met"}
      </span>
      {streak > 1 && <span>{streak} days in a row</span>}
    </div>
  );
}
