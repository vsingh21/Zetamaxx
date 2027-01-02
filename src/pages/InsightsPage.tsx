import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import ColumnChart from "../components/charts/ColumnChart";
import OperationTrend from "../components/charts/OperationTrend";
import TimesTable from "../components/charts/TimesTable";
import TrendChart from "../components/charts/TrendChart";
import Navbar from "../components/common/Navbar";
import Activity from "../components/insights/Activity";
import Overview from "../components/insights/Overview";
import RecentDrills from "../components/insights/RecentDrills";
import SlowestRepeats from "../components/insights/SlowestRepeats";
import WeakSpots from "../components/insights/WeakSpots";
import { useDrills } from "../hooks/useDrills";
import { usePreferences } from "../hooks/usePreferences";
import { OPERATION_SYMBOLS, PRESETS, operationLabel } from "../lib/gameLogic";
import {
  currentStreak,
  drillsLike,
  rolling5,
  scoreOf,
  setupKey,
  summarize,
  timesTable,
  trend,
} from "../lib/insights";
import type { Bucket, Drill, SavedDrill } from "../types";

export default function InsightsPage() {
  const { drills, status } = useDrills();
  const failed = status === "failed";

  return (
    <>
      <Navbar />
      <main className="page">
        {drills.length > 0 && (status === "ready" || failed) ? (
          <Insights drills={drills} />
        ) : (
          <>
            <h1>Insights</h1>
            {failed ? (
              <p role="alert" className="error-note">
                Your drills couldn't be loaded. Check your connection and
                refresh the page.
              </p>
            ) : status === "ready" ? (
              <p className="text-muted">
                Finish a drill and your progress will show up here.{" "}
                <Link to="/home" className="btn-link btn-link-strong">
                  Pick a drill
                </Link>
              </p>
            ) : (
              <div className="spinner" role="status" aria-label="Loading" />
            )}
          </>
        )}
      </main>
    </>
  );
}

function Insights({ drills }: { drills: Drill[] }) {
  // Open on whatever was played last
  const [preset, setPreset] = useState(drills[drills.length - 1].preset);
  const [now] = useState(() => new Date());
  const saved = usePreferences((s) => s.saved);
  // A saved drill is listed by name, apart from other custom drills
  const mine = saved.find((s) => savedKey(s) === preset);
  const summary = useMemo(
    () =>
      mine
        ? summarize(drillsLike(drills, mine.settings), mine.settings.preset)
        : (summarize(drills, preset) ?? summarize(drills, "all")),
    [drills, mine, preset],
  );
  const cells = useMemo(() => timesTable(drills), [drills]);
  if (!summary) return null;

  const played = new Set(drills.map((d) => d.preset));
  const slowestAverage = Math.max(
    1,
    ...summary.operations.flatMap((o) => rolling5(o.trend.map((t) => t.sec))),
  );
  const shown = Math.min(30, summary.drills.length);

  return (
    <>
      <section className="flex items-center gap-5">
        <h1>Insights</h1>
        <select
          className="select"
          aria-label="Preset"
          value={preset}
          onChange={(e) => setPreset(e.target.value)}
        >
          {PRESETS.filter((p) => played.has(p.id)).map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
          {saved
            .filter((s) => drillsLike(drills, s.settings).length > 0)
            .map((s) => (
              <option key={savedKey(s)} value={savedKey(s)}>
                {s.name}
              </option>
            ))}
          {played.has("custom") && (
            <option value="custom">All custom drills</option>
          )}
          <option value="all">All presets</option>
        </select>
      </section>

      <Overview summary={summary} streak={currentStreak(drills, now)} />
      <Activity drills={drills} now={now} />

      <section>
        <h2 className="mb-3">
          {summary.perMinute ? "Score per minute" : "Score"}
          {shown > 1 && `, last ${shown} drills`}
        </h2>
        <TrendChart
          points={trend(summary.drills, scoreOf(summary), 30)}
          height={290}
          perMinute={summary.perMinute}
          showPreset={preset === "all"}
        />
      </section>

      {summary.operations.length > 0 && (
        <section>
          <h2 className="mb-3">Seconds per answer, drill by drill</h2>
          <div className="grid grid-cols-2 gap-x-[18px] gap-y-[22px] sm:gap-[30px] min-[901px]:grid-cols-4">
            {summary.operations.map((o) => (
              <div key={o.operation} className="min-w-0">
                <div className="mb-1 flex flex-wrap items-baseline gap-x-2 font-medium">
                  <b>{OPERATION_SYMBOLS[o.operation]}</b>
                  {operationLabel(o.operation)}
                  <small className="w-full font-normal text-muted sm:ml-auto sm:w-auto">
                    {o.avgSec.toFixed(1)} s overall
                  </small>
                </div>
                <OperationTrend summary={o} max={slowestAverage} />
                <p className="mt-1 text-sm text-muted">
                  {o.count.toLocaleString("en-US")} problems, {o.pct}%
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="grid gap-x-16 gap-y-11 min-[901px]:grid-cols-2">
        <section className="min-w-0">
          <h2 className="mb-3">Best day</h2>
          <ColumnChart
            buckets={summary.byDay}
            label="Average score by day of the week"
          />
        </section>
        <section className="min-w-0">
          <h2 className="mb-3">Best hour</h2>
          <ColumnChart
            buckets={wakingHours(summary.byHour)}
            label="Average score by hour of the day"
          />
        </section>
      </div>

      <div className="-mb-4 border-t border-rule pt-8">
        <h2 className="!text-[32px] sm:!text-[36px]">Facts to practice</h2>
        <p className="text-muted">
          These use every kind of drill you have done, whatever the preset.
        </p>
      </div>
      <WeakSpots drills={drills} />
      <div className="grid gap-x-16 gap-y-11 min-[901px]:grid-cols-2">
        <section className="min-w-0">
          <h2 className="mb-2">Times tables, average seconds</h2>
          <p className="mb-3.5 text-muted">
            Half a table is enough, since 7 × 8 and 8 × 7 are counted together.
          </p>
          <TimesTable cells={cells} />
        </section>
        <SlowestRepeats drills={drills} />
      </div>

      <RecentDrills
        // Starts short again when the preset changes
        key={preset}
        drills={summary.drills}
        showPreset={preset === "all" || preset === "custom"}
      />
    </>
  );
}

/** Tells a saved drill apart from a preset id, and from others of its name. */
const savedKey = (s: SavedDrill) =>
  `saved:${setupKey(s.settings, s.settings.duration)}`;

/** Starts the day at 6am, or at the first drill if it was before that. */
function wakingHours(hours: Bucket[]): Bucket[] {
  const first = hours.findIndex((h) => h.count > 0);
  return hours.slice(Math.min(6, first));
}
