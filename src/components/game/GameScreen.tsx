import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { Answer, GameSettings } from "../../types";
import { bestPace, drillsLike, timeline } from "../../lib/insights";
import { problemSource } from "../../lib/skills";
import { useGraph, usePace } from "../../hooks/useDisplay";
import { useDrills } from "../../hooks/useDrills";
import { useGameStore } from "../../hooks/useGameStore";
import SplitStrip from "../charts/SplitStrip";

export default function GameScreen() {
  const settings = useGameStore((s) => s.settings);
  const [run, setRun] = useState(0);
  // A new key throws the whole drill away, so a restart can't leave anything
  // behind from the last one.
  return (
    <Drill
      key={run}
      settings={settings}
      onRestart={() => setRun((r) => r + 1)}
    />
  );
}

interface DrillProps {
  settings: GameSettings;
  onRestart: () => void;
}

function Drill({ settings, onRestart }: DrillProps) {
  const navigate = useNavigate();
  const { duration } = settings;
  const { shown: graphShown, toggle: toggleGraph } = useGraph();
  const paceShown = usePace((s) => s.shown);

  // Worked out once, from the drills before this one
  const [nextProblem] = useState(() =>
    problemSource(settings, useDrills.getState().drills),
  );
  const [pace] = useState(() =>
    bestPace(drillsLike(useDrills.getState().drills, settings)),
  );

  const [problem, setProblem] = useState(nextProblem);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [input, setInput] = useState("");
  const [missedAs, setMissedAs] = useState<number>(); // on this problem
  const [elapsed, setElapsed] = useState(0); // seconds

  const inputRef = useRef<HTMLInputElement>(null);
  const startedAt = useRef(0);
  const problemShownAt = useRef(0);
  const answersRef = useRef<Answer[]>([]); // current, for the timer

  // The clock reads real time on every tick, so a throttled background tab or
  // a slow frame can't stretch the drill.
  useEffect(() => {
    startedAt.current = Date.now();
    problemShownAt.current = startedAt.current;
    inputRef.current?.focus();

    const timer = setInterval(() => {
      const seconds = (Date.now() - startedAt.current) / 1000;
      if (seconds < duration) {
        setElapsed(seconds);
        return;
      }
      clearInterval(timer);
      if (answersRef.current.length === 0) {
        navigate("/home", { replace: true });
        return;
      }
      const id = useDrills
        .getState()
        .finish(settings, new Date(startedAt.current), answersRef.current);
      // Going back from the result leads to the drill setup, not a new drill
      navigate(`/drill/${id}`, { replace: true });
    }, 100);
    return () => clearInterval(timer);
  }, [duration, navigate, settings]);

  // S restarts and G toggles the graph, even while the answer field has focus
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      const action = { s: onRestart, g: toggleGraph }[e.key.toLowerCase()];
      if (!action) return;
      e.preventDefault();
      action();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onRestart, toggleGraph]);

  function handleChange(raw: string) {
    // Digits only, except a leading minus
    const value = raw.replace(/[^0-9-]/g, "").replace(/(?!^)-/g, "");
    const typed = parseInt(value, 10);
    if (typed !== problem.answer) {
      setInput(value);
      // As long as the answer but not it. Only the first try counts.
      if (missedAs === undefined && isFullLength(value, problem.answer))
        setMissedAs(typed);
      return;
    }

    const now = Date.now();
    if (now - startedAt.current >= duration * 1000) return; // time's up
    answersRef.current = [
      ...answersRef.current,
      {
        operation: problem.operation,
        operand1: problem.operand1,
        operand2: problem.operand2,
        answer: problem.answer,
        sec: (now - problemShownAt.current) / 1000,
        ...(missedAs !== undefined && { missedAs }),
      },
    ];
    problemShownAt.current = now;
    setAnswers(answersRef.current);
    setProblem(nextProblem());
    setMissedAs(undefined);
    setInput("");
  }

  const left = Math.ceil(duration - elapsed);
  const nearlyDone = left <= duration * 0.15;
  const wrong = isFullLength(input, problem.answer);

  return (
    <main
      className="grid h-dvh min-h-[480px] grid-rows-[auto_1fr_auto] px-[18px] pb-3.5 pt-[18px] sm:px-10 sm:pb-6 sm:pt-7"
      onClick={() => inputRef.current?.focus()}
    >
      <div className="flex justify-between">
        <Figure
          value={left}
          label="seconds left"
          className={nearlyDone ? "text-slow-text" : ""}
        />
        <Figure
          value={answers.length}
          label="correct"
          className="text-right"
          note={
            pace && paceShown
              ? describePace(
                  answers.length - pace.filter((t) => t <= elapsed).length,
                )
              : undefined
          }
        />
      </div>

      <div className="grid content-center justify-items-center gap-[22px]">
        <div
          aria-live="polite"
          className="whitespace-nowrap font-display font-semibold leading-none tabular-nums"
          style={{ fontSize: "clamp(68px, 15vw, 176px)" }}
        >
          {problem.displayStr}
        </div>
        <input
          ref={inputRef}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          aria-label="Your answer"
          className={`answer-input ${wrong ? "answer-wrong" : ""}`}
          aria-invalid={wrong}
          value={input}
          onChange={(e) => handleChange(e.target.value)}
        />
      </div>

      <div className="grid gap-2.5">
        {/* Keeps its height when hidden, so the problem doesn't move */}
        <div className="h-[100px]">
          {graphShown && (
            <SplitStrip
              answers={timeline(answers)}
              duration={duration}
              height={100}
              now={elapsed}
            />
          )}
        </div>
        <div className="flex justify-center gap-[22px]">
          <button type="button" className="btn-link" onClick={onRestart}>
            Restart <kbd>S</kbd>
          </button>
          <button type="button" className="btn-link" onClick={toggleGraph}>
            {graphShown ? "Hide graph" : "Show graph"} <kbd>G</kbd>
          </button>
          <button
            type="button"
            className="btn-link"
            onClick={() => navigate("/home")}
          >
            Quit
          </button>
        </div>
      </div>
    </main>
  );
}

const isFullLength = (typed: string, answer: number) =>
  typed.replace("-", "").length >= String(answer).length;

/** How many more answers than your best drill had by now. */
function describePace(ahead: number): string {
  if (ahead === 0) return "level with your best";
  return `${Math.abs(ahead)} ${ahead > 0 ? "ahead of" : "behind"} your best`;
}

function Figure({
  value,
  label,
  className,
  note,
}: {
  value: number;
  label: string;
  className: string;
  note?: string;
}) {
  return (
    <div className={className}>
      <b className="block font-display text-[52px] font-semibold leading-none tabular-nums sm:text-[72px]">
        {value}
      </b>
      <small className="text-muted">{label}</small>
      {note && <small className="block tabular-nums">{note}</small>}
    </div>
  );
}
