import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { GameSettings, ProblemAttempt } from "../../types";
import { generateProblem } from "../../lib/gameLogic";
import { timeline, toAnswers } from "../../lib/insights";
import { useGameStore } from "../../hooks/useGameStore";
import { useGraph } from "../../hooks/useGraph";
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
  const setLastResult = useGameStore((s) => s.setLastResult);
  const { duration } = settings;
  const { shown: graphShown, toggle: toggleGraph } = useGraph();

  const [problem, setProblem] = useState(() => generateProblem(settings));
  const [attempts, setAttempts] = useState<ProblemAttempt[]>([]);
  const [input, setInput] = useState("");
  const [elapsed, setElapsed] = useState(0); // seconds

  const inputRef = useRef<HTMLInputElement>(null);
  const startedAt = useRef(0);
  const problemShownAt = useRef(0);
  const attemptsRef = useRef<ProblemAttempt[]>([]); // current, for the timer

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
      setLastResult({
        settings,
        attempts: attemptsRef.current,
        startedAt: new Date(startedAt.current).toISOString(),
      });
      navigate("/results");
    }, 100);
    return () => clearInterval(timer);
  }, [duration, navigate, setLastResult, settings]);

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
    if (parseInt(value, 10) !== problem.answer) {
      setInput(value);
      return;
    }

    const now = Date.now();
    if (now - startedAt.current >= duration * 1000) return; // time's up
    attemptsRef.current = [
      ...attemptsRef.current,
      {
        operation: problem.operation,
        operand1: problem.operand1,
        operand2: problem.operand2,
        correctAnswer: problem.answer,
        userAnswer: problem.answer,
        isCorrect: true,
        timeTakenMs: now - problemShownAt.current,
      },
    ];
    problemShownAt.current = now;
    setAttempts(attemptsRef.current);
    setProblem(generateProblem(settings));
    setInput("");
  }

  const left = Math.ceil(duration - elapsed);
  const nearlyDone = left <= duration * 0.15;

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
          value={attempts.length}
          label="correct"
          className="text-right"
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
          className="answer-input"
          value={input}
          onChange={(e) => handleChange(e.target.value)}
        />
      </div>

      <div className="grid gap-2.5">
        {/* Keeps its height when hidden, so the problem doesn't move */}
        <div className="h-[100px]">
          {graphShown && (
            <SplitStrip
              answers={timeline(toAnswers(attempts))}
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

function Figure({
  value,
  label,
  className,
}: {
  value: number;
  label: string;
  className: string;
}) {
  return (
    <div className={className}>
      <b className="block font-display text-[52px] font-semibold leading-none tabular-nums sm:text-[72px]">
        {value}
      </b>
      <small className="text-muted">{label}</small>
    </div>
  );
}
