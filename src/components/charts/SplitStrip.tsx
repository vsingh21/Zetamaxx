import type { TimedAnswer } from "../../types";
import { problemText } from "../../lib/insights";
import Bar from "./Bar";
import Chart from "./Chart";
import { clamp } from "./scale";

interface Props {
  answers: TimedAnswer[];
  duration: number; // seconds
  height: number;
  /** Mark this many of the slowest answers. */
  slowest?: number;
  /** Name the marked answers above their bars. */
  labels?: boolean;
  /** Draw a dashed line at this many seconds. */
  average?: number;
  /** Seconds elapsed, for a drill in progress. */
  now?: number;
}

/**
 * A drill on a time axis. Each bar is one problem, as wide and as tall as the
 * time it took.
 */
export default function SplitStrip({
  answers,
  duration,
  height,
  slowest = 0,
  labels = false,
  average,
  now,
}: Props) {
  const ranked = [...answers].sort((a, b) => b.sec - a.sec).slice(0, slowest);
  const marked = new Set(ranked.map((a) => a.index));
  const live = now !== undefined;

  function draw(width: number) {
    const top = labels ? 40 : 8;
    const base = height - 22;
    const longest = Math.max(4, ...answers.map((a) => a.sec));
    const x = (sec: number) => (Math.min(sec, duration) / duration) * width;
    const y = (sec: number) => base - (sec / longest) * (base - top);
    const middle = (a: TimedAnswer) => (x(a.start) + x(a.start + a.sec)) / 2;
    const gap = width < 500 ? 1 : 2;

    // Skip a label that would overlap one for a slower answer.
    const placed: { at: number; half: number }[] = [];
    const named = (labels ? ranked : []).flatMap((a) => {
      const text = problemText(a);
      const half = Math.max(text.length * 4.3, 24);
      const at = clamp(middle(a), half, width - half);
      if (placed.some((p) => Math.abs(p.at - at) < p.half + half + 6))
        return [];
      placed.push({ at, half });
      return [{ a, text, at }];
    });

    const step = duration >= 120 ? (width < 500 ? 60 : 30) : duration / 2;
    const ticks: number[] = [];
    for (let t = 0; t <= duration; t += step) ticks.push(t);

    return {
      points: live
        ? []
        : answers.map((a) => ({
            x: middle(a),
            y: y(a.sec),
            value: `${problemText(a)} = ${a.answer}`,
            label: `${a.sec.toFixed(1)} s, problem ${a.index + 1}`,
          })),
      body: (
        <>
          {answers.map((a) => (
            <Bar
              key={a.index}
              className={marked.has(a.index) ? "chart-bar-slow" : "chart-bar"}
              x={x(a.start)}
              y={y(a.sec)}
              width={Math.max(1, x(a.start + a.sec) - x(a.start) - gap)}
              height={base - y(a.sec)}
            />
          ))}
          <line x1={0} x2={width} y1={base} y2={base} className="chart-base" />
          {average !== undefined && (
            <line
              x1={0}
              x2={width}
              y1={y(average)}
              y2={y(average)}
              className="chart-average"
            />
          )}
          {named.map(({ a, text, at }) => (
            <g key={a.index} textAnchor="middle">
              <text x={at} y={y(a.sec) - 20} className="label">
                {text}
              </text>
              <text x={at} y={y(a.sec) - 6}>
                {a.sec.toFixed(1)} s
              </text>
            </g>
          ))}
          {ticks.map((t) => (
            <text
              key={t}
              x={x(t)}
              y={height - 5}
              textAnchor={t === 0 ? "start" : t === duration ? "end" : "middle"}
            >
              {t === 0 || t === duration ? `${t} s` : t}
            </text>
          ))}
          {live && (
            <line
              x1={x(now)}
              x2={x(now)}
              y1={top - 4}
              y2={base}
              className="chart-now"
            />
          )}
        </>
      ),
    };
  }

  const summary = ranked
    .map((a) => `${problemText(a)}, ${a.sec.toFixed(1)} seconds`)
    .join("; ");
  return (
    <Chart
      height={height}
      label={
        live
          ? "Your answers so far"
          : `Time taken on each of ${answers.length} problems. Slowest: ${summary}`
      }
      draw={draw}
    />
  );
}
