import { useEffect, useMemo } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import SplitStrip from "../components/charts/SplitStrip";
import TrendChart from "../components/charts/TrendChart";
import Navbar from "../components/common/Navbar";
import MissedAnswers from "../components/results/MissedAnswers";
import OperationBars from "../components/results/OperationBars";
import { GUEST, useDrills } from "../hooks/useDrills";
import { useGameStore } from "../hooks/useGameStore";
import { usePreferences } from "../hooks/usePreferences";
import { formatDuration, formatWhen } from "../lib/format";
import { operationSymbols } from "../lib/gameLogic";
import {
  compareOperations,
  compareScore,
  drillsLike,
  firstTryPct,
  mean,
  perMinute,
  round1,
  timeline,
  trend,
} from "../lib/insights";
import { drillName } from "../lib/savedDrills";
import type { Drill, DrillComparison } from "../types";

/** One drill's result, straight after playing it or any time later. */
export default function DrillPage() {
  const { id } = useParams();
  const { drills, status } = useDrills();
  const drill = drills.find((d) => d.id === id);
  // The answers of an older drill arrive after its score
  const waiting = status === "loading" || status === "scores";

  return (
    <>
      <Navbar />
      <main className="page">
        {drill && (drill.answers.length > 0 || !waiting) ? (
          <Report key={id} drill={drill} drills={drills} />
        ) : waiting ? (
          <div className="spinner" role="status" aria-label="Loading" />
        ) : (
          <>
            <h1>Drill not found</h1>
            <p className="text-muted">
              {status === "failed"
                ? "Your drills couldn't be loaded. Check your connection and refresh the page."
                : "It isn't one of yours, or it was never saved."}{" "}
              <Link to="/home" className="btn-link btn-link-strong">
                Pick a drill
              </Link>
            </p>
          </>
        )}
      </main>
    </>
  );
}

function Report({ drill, drills }: { drill: Drill; drills: Drill[] }) {
  const navigate = useNavigate();
  const setSettings = useGameStore((s) => s.setSettings);
  const saved = usePreferences((s) => s.saved);
  const { settings, answers } = drill;
  const playable = settings.operations !== undefined;
  const previous = useMemo(
    () =>
      playable
        ? drillsLike(drills, drill.settings).filter((d) => d.at < drill.at)
        : [],
    [drill, drills, playable],
  );

  function open(path: string) {
    if (playable) setSettings(settings);
    navigate(path);
  }

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key.toLowerCase() !== "s" || e.metaKey || e.ctrlKey || e.altKey)
        return;
      if (!playable) return;
      setSettings(settings);
      navigate("/game");
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [navigate, playable, setSettings, settings]);

  const average = mean(answers.map((a) => a.sec));
  const marked = answers.length > 6 ? 3 : 1;
  const comparison = compareScore(previous);
  const [headline, detail] = describeScore(drill, comparison);
  const history = [...previous, drill];
  const firstTry = firstTryPct([drill]);

  return (
    <>
      <section className="flex flex-wrap items-center gap-x-9 gap-y-5 pt-4">
        <div className="big-number text-[112px] sm:text-[150px]">
          {drill.score}
        </div>
        <div className="flex-[1_1_100%] sm:flex-1">
          <p className="mb-1.5 text-muted">
            {drillName(settings, saved)}
            {playable && `, ${operationSymbols(settings)}`},{" "}
            {formatWhen(drill.at, new Date())}
          </p>
          <h1 className="!text-[28px] sm:!text-[36px]">{headline}</h1>
          {detail && <p className="mt-1.5 text-xl text-muted">{detail}</p>}
        </div>
        <div className="w-full sm:w-60">
          {playable && (
            <button
              type="button"
              className="btn-primary w-full"
              onClick={() => open("/game")}
            >
              Go again <kbd>S</kbd>
            </button>
          )}
          <div className="mt-2 flex justify-around">
            <button
              type="button"
              className="btn-link btn-link-strong"
              onClick={() => open("/home")}
            >
              Change drill
            </button>
            <button
              type="button"
              className="btn-link btn-link-strong"
              onClick={() => navigate("/insights")}
            >
              Insights
            </button>
          </div>
        </div>
      </section>

      {answers.length > 0 && drill.ordered && (
        <section>
          <div className="heading-row">
            <h2>Where the time went</h2>
            <p className="text-muted">
              {marked === 3
                ? "Your three slowest answers are marked."
                : "Your slowest answer is marked."}{" "}
              The dashed line is this drill's average, {average.toFixed(1)} s.
            </p>
          </div>
          <SplitStrip
            answers={timeline(answers)}
            duration={drill.duration}
            height={230}
            slowest={marked}
            labels
            average={average}
          />
        </section>
      )}

      <div className="grid gap-x-16 gap-y-11 min-[901px]:grid-cols-2">
        {answers.length > 0 && (
          <section className="min-w-0">
            <h2 className="mb-3">Seconds per answer</h2>
            <OperationBars
              operations={compareOperations(answers, previous)}
              previousCount={comparison?.previousCount ?? 0}
            />
          </section>
        )}
        {history.length > 1 && (
          <section className="min-w-0">
            <h2 className="mb-3">
              Last {Math.min(20, history.length)} drills like this
            </h2>
            <TrendChart
              points={trend(history, (d) => d.score, 20)}
              height={210}
            />
          </section>
        )}
      </div>

      <MissedAnswers answers={answers} />

      <footer className="flex flex-wrap items-baseline gap-x-9 gap-y-3 border-t border-rule pt-[18px] text-muted">
        <Fact value={round1(perMinute(drill)).toFixed(1)} label="per minute" />
        {answers.length > 0 && (
          <Fact value={`${average.toFixed(1)} s`} label="per answer" />
        )}
        {firstTry !== null && (
          <Fact value={`${firstTry}%`} label="right first time" />
        )}
        <Fact value={`${drill.duration} s`} label="drill" />
        <SaveStatus id={drill.id} />
      </footer>
    </>
  );
}

function describeScore(
  drill: Drill,
  comparison: DrillComparison | null,
): [headline: string, detail: string] {
  if (!comparison)
    return [`${drill.score} correct in ${formatDuration(drill.duration)}.`, ""];

  const { previousCount, usualScore, best } = comparison;
  const gap = round1(drill.score - usualScore);
  const usual =
    previousCount === 1
      ? `your last drill like this, ${usualScore}`
      : `your average of ${usualScore} for the last ${previousCount} drills`;
  const headline =
    gap === 0
      ? `Level with ${usual}.`
      : `${Math.abs(gap)} ${gap > 0 ? "above" : "below"} ${usual}.`;

  const short = best - drill.score;
  const detail =
    short < 0
      ? `A new best. The old one was ${best}.`
      : short === 0
        ? "Level with your best."
        : short === 1
          ? `One short of your best, ${best}.`
          : `Your best is ${best}.`;
  return [headline, detail];
}

function Fact({ value, label }: { value: string; label: string }) {
  return (
    <span>
      <b className="font-display text-[25px] font-semibold tabular-nums text-ink">
        {value}
      </b>{" "}
      {label}
    </span>
  );
}

function SaveStatus({ id }: { id: string }) {
  const { userId, pending, saving, save } = useDrills();
  const waiting = pending.some((p) => p.drill.id === id);

  return (
    <span role="status" className="text-sm sm:ml-auto">
      {!waiting ? (
        userId === GUEST ? (
          "✓ Kept in this browser"
        ) : (
          "✓ Result saved"
        )
      ) : saving ? (
        "Saving…"
      ) : (
        <span className="text-slow-text">
          Not saved yet, but kept in this browser.{" "}
          <button
            type="button"
            className="btn-link btn-link-strong"
            onClick={save}
          >
            Try again
          </button>
        </span>
      )}
    </span>
  );
}
