/** Round tick values covering lo–hi, never closer together than 1. */
export function niceTicks(lo: number, hi: number, count: number): number[] {
  if (lo === hi) {
    lo = Math.max(0, lo - 1);
    hi += 1;
  }
  const raw = Math.max(1, (hi - lo) / count);
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = ([1, 2, 5, 10].find((k) => k * power >= raw) ?? 10) * power;
  const ticks: number[] = [];
  for (let v = Math.floor(lo / step) * step; v < hi + step; v += step) {
    ticks.push(v);
  }
  return ticks;
}

export const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, v));

export const linePath = (points: { x: number; y: number }[]) =>
  points
    .map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join("");
