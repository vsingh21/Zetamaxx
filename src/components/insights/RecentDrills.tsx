import { useState } from "react";
import { Link } from "react-router-dom";
import { usePreferences } from "../../hooks/usePreferences";
import type { Drill } from "../../types";
import { formatDay, formatTime } from "../../lib/format";
import { mean, perMinute } from "../../lib/insights";
import { drillName } from "../../lib/savedDrills";

const SHOWN = 10;

interface Props {
  drills: Drill[]; // oldest first
  showPreset: boolean;
}

export default function RecentDrills({ drills, showPreset }: Props) {
  const saved = usePreferences((s) => s.saved);
  const [all, setAll] = useState(false);

  return (
    <section>
      <h2 className="mb-3">Recent drills</h2>
      <div className="overflow-x-auto">
        <table className="data-table">
          <thead>
            <tr>
              <th>When</th>
              {showPreset && <th>Preset</th>}
              <th className="num">Correct</th>
              <th className="num">Per minute</th>
              <th className="num">Seconds each</th>
            </tr>
          </thead>
          <tbody>
            {drills
              .slice(all ? 0 : -SHOWN)
              .reverse()
              .map((d) => (
                <tr key={d.id}>
                  <td>
                    <Link to={`/drill/${d.id}`} className="btn-link !text-ink">
                      {formatDay(d.at)}{" "}
                      <span className="text-muted">{formatTime(d.at)}</span>
                    </Link>
                  </td>
                  {showPreset && <td>{drillName(d.settings, saved)}</td>}
                  <td className="num font-semibold">{d.score}</td>
                  <td className="num">{perMinute(d).toFixed(1)}</td>
                  <td className="num">
                    {d.answers.length
                      ? mean(d.answers.map((a) => a.sec)).toFixed(1)
                      : "–"}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      {!all && drills.length > SHOWN && (
        <button
          type="button"
          className="btn-link btn-link-strong mt-2"
          onClick={() => setAll(true)}
        >
          Show all {drills.length}
        </button>
      )}
    </section>
  );
}
