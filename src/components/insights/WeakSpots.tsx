import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useGameStore } from "../../hooks/useGameStore";
import { PRESETS } from "../../lib/gameLogic";
import { weakSpots } from "../../lib/skills";
import type { Drill } from "../../types";

const FOCUS = PRESETS.find((p) => p.id === "focus")!;

/** The kinds of problem that cost the most time, and a drill that targets them. */
export default function WeakSpots({ drills }: { drills: Drill[] }) {
  const navigate = useNavigate();
  const setSettings = useGameStore((s) => s.setSettings);
  const spots = useMemo(() => weakSpots(drills), [drills]);
  if (spots.length === 0) return null;
  const anyMissed = spots.some((s) => s.missedPct !== null);

  function practice() {
    setSettings(FOCUS.settings);
    navigate("/game");
  }

  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
        <div>
          <h2>Weak spots</h2>
          <p className="text-muted">
            Slower than your usual for problems of the same kind and size.
          </p>
        </div>
        <button
          type="button"
          className="btn-primary w-full sm:w-auto"
          onClick={practice}
        >
          Practice these
        </button>
      </div>
      <table className="data-table">
        <thead>
          <tr>
            <th>Kind of problem</th>
            <th className="hidden sm:table-cell">Your slowest</th>
            <th className="num">Average</th>
            <th className="num">Usual</th>
            {anyMissed && <th className="num">Missed first time</th>}
          </tr>
        </thead>
        <tbody>
          {spots.map((s) => (
            <tr key={s.id}>
              <td className="!whitespace-normal font-semibold">{s.label}</td>
              <td className="hidden text-muted sm:table-cell">{s.example}</td>
              <td className="num">{s.avgSec.toFixed(1)} s</td>
              <td className="num text-muted">{s.usualSec.toFixed(1)} s</td>
              {anyMissed && (
                <td className="num">
                  {s.missedPct === null ? "–" : `${s.missedPct}%`}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
