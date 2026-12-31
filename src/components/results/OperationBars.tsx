import type { OperationComparison } from "../../types";
import { OPERATION_SYMBOLS, operationLabel } from "../../lib/gameLogic";

interface Props {
  operations: OperationComparison[];
  /** Drills behind the "usual" markers; 0 hides the explanation. */
  previousCount: number;
}

/** Seconds per answer by operation, with a tick at the usual time. */
export default function OperationBars({ operations, previousCount }: Props) {
  const longest = Math.max(
    ...operations.flatMap((o) => [o.avgSec, o.usualSec ?? 0]),
    0.1,
  );
  const bySpeed = [...operations].sort((a, b) => a.avgSec - b.avgSec);
  const fastest = bySpeed[0];
  const slowest = bySpeed[bySpeed.length - 1];
  const differ = fastest.avgSec !== slowest.avgSec;
  const hasUsual = operations.some((o) => o.usualSec !== null);
  const width = (sec: number) => `${(sec / longest) * 98}%`;

  return (
    <>
      {operations.map((o) => (
        <div
          key={o.operation}
          className="grid grid-cols-[1fr_auto] items-center gap-x-3.5 gap-y-1 py-2 sm:grid-cols-[140px_1fr_142px]"
        >
          <span>
            <b className="inline-block w-[1.2em] font-semibold">
              {OPERATION_SYMBOLS[o.operation]}
            </b>
            {operationLabel(o.operation)}
          </span>
          <span className="relative order-3 col-span-2 h-3 sm:order-none sm:col-span-1 sm:h-4">
            <span
              className="block h-full rounded-r"
              style={{
                width: width(o.avgSec),
                background:
                  differ && o === slowest ? "var(--slow)" : "var(--mark)",
              }}
            />
            {o.usualSec !== null && (
              <span
                className="absolute -bottom-1 -top-1 w-[3px] bg-ink"
                style={{
                  left: width(o.usualSec),
                  boxShadow: "0 0 0 2px var(--bg)",
                }}
              />
            )}
          </span>
          <span className="whitespace-nowrap tabular-nums">
            <b className="font-semibold">{o.avgSec.toFixed(1)} s</b>{" "}
            <span className="text-muted">{o.count} solved</span>
          </span>
        </div>
      ))}
      <p className="mt-2 text-[15px] text-muted">
        {hasUsual && (
          <>
            <span className="mr-2 inline-block h-3.5 w-[3px] bg-ink align-[-2px]" />
            Your usual, from the last{" "}
            {previousCount === 1 ? "drill" : `${previousCount} drills`} like
            this.{" "}
          </>
        )}
        {differ &&
          `${operationLabel(fastest.operation)} was fastest, ${operationLabel(slowest.operation).toLowerCase()} slowest.`}
      </p>
    </>
  );
}
