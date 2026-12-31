import type { OperationSummary } from "../../types";
import { formatDay } from "../../lib/format";
import { operationLabel } from "../../lib/gameLogic";
import { rolling5 } from "../../lib/insights";
import Chart from "./Chart";
import { linePath } from "./scale";

const HEIGHT = 140;

interface Props {
  summary: OperationSummary;
  /** Top of the scale in seconds, shared so the charts can be compared. */
  max: number;
}

/** Seconds per answer for one operation, smoothed over five drills. */
export default function OperationTrend({ summary, max }: Props) {
  const { trend, operation } = summary;
  if (trend.length < 2) return null;
  const averages = rolling5(trend.map((t) => t.sec));
  const latest = averages[averages.length - 1];
  const step = Math.max(1, Math.ceil(max / 4));
  const top = Math.ceil(max / step) * step;

  function draw(width: number) {
    const left = 26;
    const right = 34;
    const base = HEIGHT - 22;
    const x = (i: number) =>
      left + (i / (trend.length - 1)) * (width - left - right);
    const y = (sec: number) => base - (sec / top) * (base - 14);
    const ticks: number[] = [];
    for (let t = 0; t <= top; t += step) ticks.push(t);

    return {
      points: trend.map((t, i) => ({
        x: x(i),
        y: y(averages[i]),
        value: `${t.sec.toFixed(1)} s`,
        label: formatDay(t.at),
      })),
      body: (
        <>
          {ticks.map((t) => (
            <g key={t}>
              <line
                x1={left}
                x2={width - right}
                y1={y(t)}
                y2={y(t)}
                className="chart-grid"
              />
              <text x={left - 7} y={y(t) + 4} textAnchor="end">
                {t}
              </text>
            </g>
          ))}
          <text x={left} y={HEIGHT - 5}>
            {formatDay(trend[0].at)}
          </text>
          <text x={width - right} y={HEIGHT - 5} textAnchor="end">
            {formatDay(trend[trend.length - 1].at)}
          </text>
          <path
            className="chart-line"
            d={linePath(averages.map((v, i) => ({ x: x(i), y: y(v) })))}
          />
          <circle
            cx={width - right}
            cy={y(latest)}
            r={4}
            className="chart-dot-last"
          />
          <text x={width - right + 8} y={y(latest) + 4} className="label">
            {latest.toFixed(1)}
          </text>
        </>
      ),
    };
  }

  return (
    <Chart
      height={HEIGHT}
      label={`${operationLabel(operation)}: ${averages[0].toFixed(1)} seconds per answer at first, ${latest.toFixed(1)} now`}
      draw={draw}
    />
  );
}
