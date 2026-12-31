import type { TimesTableCell } from "../../types";

const NUMBERS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
// Written out in full so Tailwind can find the class names. Fast to slow.
const SHADES = ["heat-1", "heat-2", "heat-3", "heat-4", "heat-5"];

/** Average seconds per multiplication fact, shaded from fast to slow. */
export default function TimesTable({ cells }: { cells: TimesTableCell[] }) {
  const times = cells.flatMap((c) => c.avgSec ?? []);
  if (times.length === 0) {
    return (
      <p className="text-muted">
        Solve some multiplication problems up to 12 × 12 to fill this in.
      </p>
    );
  }
  const fastest = Math.min(...times);
  const size = (Math.max(...times) - fastest) / SHADES.length;
  const shade = (sec: number) =>
    SHADES[
      size === 0
        ? 0
        : Math.min(SHADES.length - 1, Math.floor((sec - fastest) / size))
    ];
  const byFact = new Map(cells.map((c) => [`${c.a}x${c.b}`, c]));

  return (
    <>
      <table className="heat">
        <caption className="sr-only">
          Average seconds for each times-table fact
        </caption>
        <tbody>
          {NUMBERS.map((a) => (
            <tr key={a}>
              <th scope="row">{a}</th>
              {NUMBERS.map((b) => {
                const cell = byFact.get(`${a}x${b}`);
                if (!cell) return <td key={b} />;
                if (cell.avgSec === null)
                  return (
                    <td
                      key={b}
                      className="heat-none"
                      title={`${a} × ${b}: no answers yet`}
                    >
                      –
                    </td>
                  );
                return (
                  <td
                    key={b}
                    className={shade(cell.avgSec)}
                    title={`${a} × ${b} = ${a * b}: ${cell.avgSec.toFixed(1)} s over ${cell.count} answer${cell.count > 1 ? "s" : ""}`}
                  >
                    {cell.avgSec.toFixed(1)}
                  </td>
                );
              })}
            </tr>
          ))}
          <tr>
            <th aria-hidden="true">×</th>
            {NUMBERS.map((b) => (
              <th key={b} scope="col">
                {b}
              </th>
            ))}
          </tr>
        </tbody>
      </table>
      {size > 0 && (
        <div className="mt-3 flex items-center gap-0.5 text-xs text-muted">
          <span className="mr-1">Fast</span>
          {SHADES.map((name, i) => (
            <span
              key={name}
              className={`${name} min-w-9 rounded-[3px] px-1.5 py-0.5 text-center tabular-nums`}
            >
              {(fastest + size * i).toFixed(1)}
              {i === SHADES.length - 1 && "+"}
            </span>
          ))}
          <span className="ml-1">Slow</span>
        </div>
      )}
    </>
  );
}
