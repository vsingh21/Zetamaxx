import type { Drill } from "../../types";
import { formatDay, formatTime } from "../../lib/format";
import { presetLabel } from "../../lib/gameLogic";
import { mean, perMinute } from "../../lib/insights";

interface Props {
  drills: Drill[]; // oldest first
  showPreset: boolean;
}

export default function RecentDrills({ drills, showPreset }: Props) {
  return (
    <section>
      <h2 className="mb-3">Recent drills</h2>
      <div
        className="max-h-[236px] overflow-auto pr-3 [scrollbar-color:var(--muted)_transparent] [scrollbar-width:thin]"
        tabIndex={0}
        role="region"
        aria-label="Recent drills"
      >
        <table className="data-table">
          <thead className="sticky top-0 bg-bg">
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
              .slice(-30)
              .reverse()
              .map((d) => (
                <tr key={d.id}>
                  <td>
                    {formatDay(d.at)}{" "}
                    <span className="text-muted">{formatTime(d.at)}</span>
                  </td>
                  {showPreset && <td>{presetLabel(d.preset)}</td>}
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
    </section>
  );
}
