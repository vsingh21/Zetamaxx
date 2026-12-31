import { useMemo, useState } from "react";
import type { Drill } from "../../types";
import { slowestRepeats } from "../../lib/insights";

export default function SlowestRepeats({ drills }: { drills: Drill[] }) {
  const [minCount, setMinCount] = useState(3);
  const problems = useMemo(
    () => slowestRepeats(drills, minCount),
    [drills, minCount],
  );

  return (
    <section className="min-w-0">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2>Slowest repeats</h2>
        <label className="text-sm text-muted">
          Seen at least{" "}
          <select
            className="select !px-1 !py-0.5"
            value={minCount}
            onChange={(e) => setMinCount(Number(e.target.value))}
          >
            <option value={3}>3 times</option>
            <option value={2}>2 times</option>
          </select>
        </label>
      </div>
      {problems.length === 0 ? (
        <p className="text-muted">
          No problem has come up {minCount} times and stood out as slow yet.
        </p>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th>Problem</th>
              <th className="w-[28%] sm:w-2/5">
                <span className="sr-only">Relative time</span>
              </th>
              <th className="num">Average</th>
              <th className="num">Seen</th>
            </tr>
          </thead>
          <tbody>
            {problems.map((p) => (
              <tr key={p.text}>
                <td className="font-semibold">{p.text}</td>
                <td>
                  <span
                    className="block h-2 rounded-r bg-slow"
                    style={{
                      width: `${(p.avgSec / problems[0].avgSec) * 100}%`,
                    }}
                  />
                </td>
                <td className="num">{p.avgSec.toFixed(1)} s</td>
                <td className="num text-muted">{p.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
