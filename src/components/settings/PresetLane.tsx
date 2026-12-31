import type { Drill, GameSettings } from "../../types";
import { formatDuration } from "../../lib/format";
import { OPERATIONS, OPERATION_SYMBOLS } from "../../lib/gameLogic";
import { scoreOf, summarize, trend } from "../../lib/insights";
import TrendChart from "../charts/TrendChart";

interface Props {
  id: string;
  label: string;
  /** What the drill contains; missing for Custom until something is changed. */
  settings?: GameSettings;
  selected: boolean;
  /** Past drills, or null while they load or if they couldn't be loaded. */
  drills: Drill[] | null;
  canStart: boolean;
  onSelect?: () => void;
  onStart: () => void;
}

export default function PresetLane({
  id,
  label,
  settings,
  selected,
  drills,
  canStart,
  onSelect,
  onStart,
}: Props) {
  const summary = drills && summarize(drills, id);
  const operations =
    settings &&
    OPERATIONS.filter((op) => settings.operations[op].enabled)
      .map((op) => OPERATION_SYMBOLS[op])
      .join(" ");

  return (
    <div className={`lane ${selected ? "lane-selected" : ""}`}>
      <button
        type="button"
        className="lane-pick"
        aria-pressed={selected}
        disabled={!onSelect}
        onClick={onSelect}
      >
        <span className="lane-name">{label}</span>
        <span className="text-[15px] text-muted sm:text-[17px]">
          {settings ? (
            <>
              <span className="tracking-[0.1em]">{operations}</span>
              <span className="ml-3.5">
                {formatDuration(settings.duration)}
              </span>
            </>
          ) : (
            "Change anything below"
          )}
        </span>
      </button>
      <span className="lane-spark">
        {summary && (
          <TrendChart
            bare
            height={46}
            points={trend(summary.drills, scoreOf(summary), 20)}
          />
        )}
      </span>
      <span className="lane-figure">
        {summary && (
          <>
            <b>{summary.recentAvg.toFixed(1)}</b>
            <small>
              {summary.perMinute
                ? "avg per min"
                : summary.recentCount === 1
                  ? "last drill"
                  : `last ${summary.recentCount} avg`}
            </small>
          </>
        )}
      </span>
      <span className="lane-figure">
        {summary ? (
          <>
            <b>{summary.best}</b>
            <small>best</small>
          </>
        ) : (
          drills && id !== "custom" && <small>Not tried yet</small>
        )}
      </span>
      {selected && (
        <span className="lane-start">
          <button
            type="button"
            className="btn-primary w-full"
            disabled={!canStart}
            onClick={onStart}
          >
            Start
          </button>
        </span>
      )}
    </div>
  );
}
