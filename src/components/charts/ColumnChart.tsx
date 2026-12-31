import type { Bucket } from "../../types";
import Bar from "./Bar";
import Chart from "./Chart";
import { clamp } from "./scale";

const HEIGHT = 150;

/** Average score per bucket, with the best one highlighted and labelled. */
export default function ColumnChart({
  buckets,
  label,
}: {
  buckets: Bucket[];
  label: string;
}) {
  const max = Math.max(...buckets.map((b) => b.value ?? 0));
  const best = buckets.findIndex((b) => b.value === max);

  function draw(width: number) {
    const slot = width / buckets.length;
    const barWidth = Math.min(24, slot - 3);
    const base = HEIGHT - 22;
    const x = (i: number) => (i + 0.5) * slot;
    const y = (v: number) => base - (max ? v / max : 0) * (base - 20);
    const every = slot < 32 ? 3 : 1;

    return {
      points: buckets.map((b, i) => ({
        x: x(i),
        y: y(b.value ?? 0),
        value: b.value === null ? "No drills" : `${b.value} average`,
        label: b.count
          ? `${b.label}, ${b.count} drill${b.count > 1 ? "s" : ""}`
          : b.label,
      })),
      body: (
        <>
          <line x1={0} x2={width} y1={base} y2={base} className="chart-base" />
          {buckets.map((b, i) => (
            <g key={b.label}>
              {b.value !== null && (
                <Bar
                  className={i === best ? "chart-bar-best" : "chart-bar"}
                  x={x(i) - barWidth / 2}
                  y={y(b.value)}
                  width={barWidth}
                  height={base - y(b.value)}
                />
              )}
              {i % every === 0 && (
                <text x={x(i)} y={HEIGHT - 5} textAnchor="middle">
                  {b.label}
                </text>
              )}
            </g>
          ))}
          {best >= 0 && (
            <text
              x={clamp(x(best), 14, width - 14)}
              y={y(max) - 7}
              textAnchor="middle"
              className="label"
            >
              {max}
            </text>
          )}
        </>
      ),
    };
  }

  return (
    <Chart
      height={HEIGHT}
      label={`${label}.${best >= 0 ? ` Best: ${buckets[best].label}, ${max}` : ""}`}
      draw={draw}
    />
  );
}
