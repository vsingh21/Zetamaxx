import type { ReactNode } from "react";
import type { DrillSummary } from "../../types";

const steadiness = (spread: number) =>
  spread <= 3 ? "very consistent" : spread <= 7 ? "moderate" : "inconsistent";

/** The recent average, how it is changing, and the all-time totals. */
export default function Overview({
  summary,
  streak,
}: {
  summary: DrillSummary;
  streak: number;
}) {
  const { recentCount, recentAvg, previousAvg, changePct, spread } = summary;
  const unit = summary.perMinute ? "per minute" : "correct";

  return (
    <section className="grid grid-cols-[auto_1fr] items-center gap-[18px] sm:gap-[30px] min-[901px]:grid-cols-[auto_minmax(220px,300px)_1fr]">
      <div className="big-number text-[84px] sm:text-[120px]">
        {recentAvg.toFixed(1)}
      </div>
      <div>
        <h2 className="mb-1.5 !text-[21px] sm:!text-[25px]">
          {recentCount === 1
            ? `${unit} in your only drill so far`
            : `${unit}, averaged over your last ${recentCount} drills`}
        </h2>
        {changePct !== null && previousAvg !== null && (
          <p>
            {changePct === 0 ? (
              "Level with"
            ) : (
              <>
                <b className="font-semibold">
                  {changePct > 0 ? "▲" : "▼"} {Math.abs(changePct)}%
                </b>{" "}
                {changePct > 0 ? "up on" : "down from"}
              </>
            )}{" "}
            the five before ({previousAvg.toFixed(1)})
          </p>
        )}
      </div>
      <dl className="col-span-full flex flex-wrap gap-x-[34px] gap-y-3.5 min-[901px]:col-span-1 min-[901px]:justify-end">
        <Stat label="Best">{summary.best}</Stat>
        {spread !== null && (
          <Stat
            label={`Spread, last ${Math.min(10, summary.drills.length)}`}
            note={`per min, ${steadiness(spread)}`}
          >
            ±{spread}
          </Stat>
        )}
        {summary.firstTryPct !== null && (
          <Stat label="Right first time">{summary.firstTryPct}%</Stat>
        )}
        <Stat label="Drills">{summary.drills.length}</Stat>
        <Stat label="Problems">{summary.problems.toLocaleString("en-US")}</Stat>
        <Stat label="Streak" note={streak === 1 ? "day" : "days"}>
          {streak}
        </Stat>
      </dl>
    </section>
  );
}

function Stat({
  label,
  note,
  children,
}: {
  label: string;
  note?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="font-display text-[27px] font-semibold leading-tight tabular-nums">
        {children}
        {note && (
          <small className="ml-1 font-sans text-sm font-normal text-muted">
            {note}
          </small>
        )}
      </dd>
    </div>
  );
}
