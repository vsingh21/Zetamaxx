import type { Drill, GameSettings } from "../../types";
import { formatDuration } from "../../lib/format";
import { OPERATIONS, operationSymbols, presetLabel } from "../../lib/gameLogic";
import { setupKey, summarize, trend, scoreOf } from "../../lib/insights";
import TrendChart from "../charts/TrendChart";

interface Props {
  settings: GameSettings;
  /** Past drills, or null while they load or if they couldn't be loaded. */
  drills: Drill[] | null;
  onStart: () => void;
  onUndo: () => void;
}

/** What is about to be played, how it has gone before, and Start. */
export default function StartPanel({
  settings,
  drills,
  onStart,
  onUndo,
}: Props) {
  const custom = settings.preset === "custom";
  const canStart = OPERATIONS.some((op) => settings.operations[op].enabled);
  const summary =
    drills &&
    summarize(custom ? sameSetup(drills, settings) : drills, settings.preset);

  return (
    <section aria-label="Selected drill" className="flex flex-col">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="!text-[32px]">{presetLabel(settings.preset)}</h2>
        {custom && (
          <button type="button" className="btn-link !py-0" onClick={onUndo}>
            Undo changes
          </button>
        )}
      </div>
      <p className="text-muted">
        {canStart ? (
          <>
            {formatDuration(settings.duration)} of{" "}
            <span className="tracking-[0.1em]">
              {operationSymbols(settings)}
            </span>
          </>
        ) : (
          "Pick at least one kind of problem."
        )}
      </p>

      <div className="mb-5 mt-4 min-h-[108px] flex-1">
        {summary ? (
          <>
            <div className="flex gap-9">
              <Figure
                value={summary.recentAvg.toFixed(1)}
                label={
                  summary.recentCount === 1
                    ? "last score"
                    : `average of last ${summary.recentCount}`
                }
              />
              <Figure value={String(summary.best)} label="best" />
            </div>
            {summary.drills.length > 1 && (
              <div className="mt-3">
                <TrendChart
                  bare
                  height={46}
                  points={trend(summary.drills, scoreOf(summary), 20)}
                />
              </div>
            )}
          </>
        ) : (
          drills &&
          canStart && (
            <p className="text-muted">
              You haven't played this one yet. Your scores will show up here.
            </p>
          )
        )}
      </div>

      <button
        type="button"
        className="btn-primary w-full"
        disabled={!canStart}
        onClick={onStart}
      >
        Start
      </button>
    </section>
  );
}

const sameSetup = (drills: Drill[], settings: GameSettings) => {
  const key = setupKey(settings, settings.duration);
  return drills.filter((d) => setupKey(d.settings, d.duration) === key);
};

function Figure({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <b className="block font-display text-[36px] font-semibold leading-none tabular-nums">
        {value}
      </b>
      <small className="text-sm text-muted">{label}</small>
    </div>
  );
}
