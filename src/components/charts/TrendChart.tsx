import type { TrendPoint } from "../../types";
import { formatDay, formatTime } from "../../lib/format";
import { presetLabel } from "../../lib/gameLogic";
import Chart from "./Chart";
import { linePath, niceTicks } from "./scale";

interface Props {
  points: TrendPoint[];
  height: number;
  perMinute?: boolean;
  showPreset?: boolean;
  /** Just the dots and line, for a small inline trend. */
  bare?: boolean;
}

/** Every drill as a dot, with the rolling five-drill average as a line. */
export default function TrendChart({
  points,
  height,
  perMinute = false,
  showPreset = false,
  bare = false,
}: Props) {
  if (points.length < 2) {
    return bare ? null : (
      <p className="text-muted">Finish one more drill to see a trend.</p>
    );
  }

  const values = points.map((p) => p.value);
  const last = points[points.length - 1];
  const best = Math.max(...values);
  const bestIndex = values.lastIndexOf(best);
  const sameDay = points[0].at.toDateString() === last.at.toDateString();

  function draw(width: number) {
    const narrow = width < 500;
    const left = bare ? 4 : 34;
    const right = bare ? 8 : narrow ? 62 : 122;
    const top = bare ? 6 : 22;
    const bottom = bare ? 6 : 26;
    const ticks = niceTicks(Math.min(...values), best, bare ? 2 : 4);
    const lo = ticks[0];
    const hi = ticks[ticks.length - 1];
    const x = (i: number) =>
      left + (i / (points.length - 1)) * (width - left - right);
    const y = (v: number) =>
      top + (1 - (v - lo) / (hi - lo)) * (height - top - bottom);
    const lastX = x(points.length - 1);

    // Keep the two labels at the end of the line from overlapping.
    let scoreY = y(last.value) + 4;
    let averageY = y(last.average ?? last.value) + 4;
    if (Math.abs(scoreY - averageY) < 16) {
      const middle = (scoreY + averageY) / 2;
      const side = scoreY <= averageY ? -8 : 8;
      scoreY = middle + side;
      averageY = middle - side;
    }

    const wanted = Math.min(points.length, narrow || sameDay ? 3 : 5);
    const dates = Array.from({ length: wanted }, (_, i) =>
      Math.round(((points.length - 1) * i) / (wanted - 1)),
    );

    return {
      points: bare
        ? []
        : points.map((p, i) => ({
            x: x(i),
            y: y(p.value),
            value: `${p.value} ${perMinute ? "per minute" : "correct"}`,
            label: `${formatDay(p.at)}, ${formatTime(p.at)}${showPreset ? `, ${presetLabel(p.preset)}` : ""}`,
          })),
      body: (
        <>
          {!bare &&
            ticks.map((t) => (
              <g key={t}>
                <line
                  x1={left}
                  x2={width - right}
                  y1={y(t)}
                  y2={y(t)}
                  className="chart-grid"
                />
                <text x={left - 8} y={y(t) + 4} textAnchor="end">
                  {t}
                </text>
              </g>
            ))}
          {points.slice(0, -1).map((p, i) => (
            <circle
              key={i}
              cx={x(i)}
              cy={y(p.value)}
              r={3}
              className="chart-dot"
            />
          ))}
          <path
            className="chart-line"
            d={linePath(
              points.flatMap((p, i) =>
                p.average === null ? [] : [{ x: x(i), y: y(p.average) }],
              ),
            )}
          />
          {!bare && bestIndex < points.length - 1 && (
            <>
              <circle
                cx={x(bestIndex)}
                cy={y(best)}
                r={4.5}
                className="chart-dot-best"
              />
              <text
                x={Math.max(left + 20, x(bestIndex))}
                y={y(best) - 10}
                textAnchor="middle"
                className="label"
              >
                Best {best}
              </text>
            </>
          )}
          <circle
            cx={lastX}
            cy={y(last.value)}
            r={bare ? 4 : 5}
            className="chart-dot-last"
          />
          {!bare && (
            <>
              <text x={lastX + 11} y={scoreY} className="label">
                Last {last.value}
              </text>
              {last.average !== null && (
                <text x={lastX + 11} y={averageY}>
                  {narrow ? "Avg" : "Last 5 average"} {last.average}
                </text>
              )}
              {dates.map((i, n) => (
                <text
                  key={i}
                  x={x(i)}
                  y={height - 6}
                  textAnchor={n === 0 ? "start" : "middle"}
                >
                  {sameDay ? formatTime(points[i].at) : formatDay(points[i].at)}
                </text>
              ))}
            </>
          )}
        </>
      ),
    };
  }

  return (
    <Chart
      height={height}
      label={`Scores over ${points.length} drills. First ${values[0]}, latest ${last.value}, best ${best}`}
      draw={draw}
    />
  );
}
