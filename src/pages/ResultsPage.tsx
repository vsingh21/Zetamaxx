import { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import SplitStrip from "../components/charts/SplitStrip";
import TrendChart from "../components/charts/TrendChart";
import Navbar from "../components/common/Navbar";
import OperationBars from "../components/results/OperationBars";
import { useAuth } from "../context/AuthContext";
import { useGameStore, type LastResult } from "../hooks/useGameStore";
import { formatDuration } from "../lib/format";
import {
  buildDrills,
  compareOperations,
  compareScore,
  mean,
  perMinute,
  round1,
  setupKey,
  timeline,
  toAnswers,
  trend,
} from "../lib/insights";
import { fetchAttempts, fetchSessions, saveGameResult } from "../lib/supabase";
import type { Drill, DrillComparison } from "../types";

export default function ResultsPage() {
  const result = useGameStore((s) => s.lastResult);
  if (!result || result.attempts.length === 0)
    return <Navigate to="/home" replace />;
  return <Results result={result} />;
}

function Results({ result }: { result: LastResult }) {
  const navigate = useNavigate();
  const userId = useAuth().user?.id;
  const previous = usePreviousDrills(result, userId);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key.toLowerCase() !== "s" || e.metaKey || e.ctrlKey || e.altKey)
        return;
      navigate("/game");
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [navigate]);

  const { settings } = result;
  const answers = useMemo(() => toAnswers(result.attempts), [result]);
  const drill: Drill = {
    id: "latest",
    at: new Date(result.startedAt),
    preset: settings.preset,
    settings,
    duration: settings.duration,
    score: answers.length,
    ordered: true,
    answers,
  };
  const average = mean(answers.map((a) => a.sec));
  const marked = answers.length > 6 ? 3 : 1;
  const comparison = previous && compareScore(previous);
  const [headline, detail] = describeScore(drill, comparison);
  const history = previous ? [...previous, drill] : [];

  return (
    <>
      <Navbar />
      <main className="page">
        <section className="flex flex-wrap items-center gap-x-9 gap-y-5 pt-4">
          <div className="big-number text-[112px] sm:text-[150px]">
            {drill.score}
          </div>
          <div className="flex-[1_1_100%] sm:flex-1">
            <h1 className="!text-[28px] sm:!text-[36px]">{headline}</h1>
            {detail && <p className="mt-1.5 text-xl text-muted">{detail}</p>}
          </div>
          <div className="w-full sm:w-60">
            <button
              type="button"
              className="btn-primary w-full"
              onClick={() => navigate("/game")}
            >
              Go again <kbd>S</kbd>
            </button>
            <div className="mt-2 flex justify-around">
              <button
                type="button"
                className="btn-link btn-link-strong"
                onClick={() => navigate("/home")}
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

        <div className="grid gap-x-16 gap-y-11 min-[901px]:grid-cols-2">
          <section className="min-w-0">
            <h2 className="mb-3">Seconds per answer</h2>
            <OperationBars
              operations={compareOperations(answers, previous ?? [])}
              previousCount={comparison?.previousCount ?? 0}
            />
          </section>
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

        <footer className="flex flex-wrap items-baseline gap-x-9 gap-y-3 border-t border-rule pt-[18px] text-muted">
          <Fact
            value={round1(perMinute(drill)).toFixed(1)}
            label="per minute"
          />
          <Fact value={`${average.toFixed(1)} s`} label="per answer" />
          <Fact value={`${drill.duration} s`} label="drill" />
          <SaveStatus result={result} userId={userId} />
        </footer>
      </main>
    </>
  );
}

/**
 * Earlier drills with the same setup, oldest first. Null until they load, and
 * if they can't be: the page is still useful without a comparison.
 */
function usePreviousDrills(result: LastResult, userId: string | undefined) {
  const [previous, setPrevious] = useState<Drill[] | null>(null);

  useEffect(() => {
    if (!userId) return;
    let current = true;
    async function load(id: string) {
      const startedAt = new Date(result.startedAt).getTime();
      const key = setupKey(result.settings, result.settings.duration);
      const sessions = (await fetchSessions(id)).filter(
        (s) =>
          new Date(s.started_at).getTime() < startedAt &&
          setupKey(s.settings, s.duration_seconds) === key,
      );
      const recent = sessions.slice(-10).map((s) => s.id);
      const attempts = await fetchAttempts(id, recent);
      if (current) setPrevious(buildDrills(sessions, attempts));
    }
    load(userId).catch((error) =>
      console.error("Failed to load earlier drills:", error),
    );
    return () => {
      current = false;
    };
  }, [result, userId]);

  return previous;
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

function SaveStatus({
  result,
  userId,
}: {
  result: LastResult;
  userId: string | undefined;
}) {
  const { saveStatus, setSaveStatus } = useGameStore();

  const save = useCallback(async () => {
    if (!userId) return;
    setSaveStatus("saving");
    const { error } = await saveGameResult(
      {
        settings: result.settings,
        attempts: result.attempts,
        totalCorrect: result.attempts.length,
        totalAttempted: result.attempts.length,
        startedAt: result.startedAt,
        durationSeconds: result.settings.duration,
      },
      userId,
    );
    // Ignore a late reply if another drill has finished since.
    if (useGameStore.getState().lastResult === result)
      setSaveStatus(error ? "error" : "saved");
  }, [result, setSaveStatus, userId]);

  useEffect(() => {
    // Read the store directly: React runs effects twice in development, and
    // the second run must see that the first has already started saving.
    if (useGameStore.getState().saveStatus === "idle") save();
  }, [save]);

  return (
    <span role="status" className="text-sm sm:ml-auto">
      {saveStatus === "saving" && "Saving…"}
      {saveStatus === "saved" && "✓ Result saved"}
      {saveStatus === "error" && (
        <span className="text-slow-text">
          This result wasn't saved.{" "}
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
