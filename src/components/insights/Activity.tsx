import { useMemo } from "react";
import { usePreferences } from "../../hooks/usePreferences";
import { activityLevel, calendar, longestStreak } from "../../lib/activity";
import { formatMinutes } from "../../lib/format";
import type { CalendarDay, Drill } from "../../types";

const WEEKS = 53;
// Written out in full so Tailwind can find the class names.
const LEVELS = ["", "calendar-1", "calendar-2", "calendar-3", "calendar-4"];

const describe = (day: CalendarDay) =>
  `${day.date.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}: ${
    day.drills
      ? `${formatMinutes(day.seconds)} min, ${day.drills} drill${day.drills > 1 ? "s" : ""}`
      : "no practice"
  }`;

/** A year of practice, one square a day, shaded against the daily goal. */
export default function Activity({
  drills,
  now,
}: {
  drills: Drill[];
  now: Date;
}) {
  const goal = usePreferences((s) => s.goal);
  const weeks = useMemo(() => calendar(drills, now, WEEKS), [drills, now]);
  const active = weeks.flat().filter((d) => d.drills > 0);
  const met = active.filter((d) => goal > 0 && d.seconds >= goal * 60).length;
  const longest = longestStreak(drills);
  const days = (n: number) => `${n} day${n === 1 ? "" : "s"}`;
  const summary = [
    `You practiced on ${days(active.length)} in the past year`,
    goal > 0 && ` and met your ${goal} minute goal on ${met}`,
    `. Your longest run is ${days(longest)}.`,
  ]
    .filter(Boolean)
    .join("");

  return (
    <section>
      <h2 className="mb-1">Practice</h2>
      <p className="mb-4 text-muted">{summary}</p>
      {/* Too narrow for a year, it keeps the latest weeks in view */}
      <div
        className="flex justify-end overflow-hidden"
        role="img"
        aria-label={summary}
      >
        <div className="calendar mr-auto">
          {weeks.map((week, w) => {
            const first = week.find((d) => d.date.getDate() === 1);
            return [
              <span
                key={`m${w}`}
                className="overflow-visible whitespace-nowrap text-xs leading-none text-muted"
              >
                {first?.date.toLocaleDateString("en-US", { month: "short" })}
              </span>,
              ...week.map((day, d) => (
                <span
                  key={`${w}-${d}`}
                  className={
                    day.future
                      ? ""
                      : `calendar-day ${LEVELS[activityLevel(day.seconds, goal)]}`
                  }
                  title={day.future ? undefined : describe(day)}
                />
              )),
            ];
          })}
        </div>
      </div>
    </section>
  );
}
