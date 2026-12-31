import { useCallback, useState, type ReactNode } from "react";
import { clamp } from "./scale";

export interface HoverPoint {
  x: number;
  y: number;
  value: string;
  label: string;
}

interface Drawing {
  body: ReactNode;
  points?: HoverPoint[];
}

interface Props {
  height: number;
  label: string;
  /** Draws the chart at the measured width. */
  draw: (width: number) => Drawing;
}

/**
 * An SVG sized to its container, with a tooltip on the nearest point for
 * pointer hover and for the left/right arrow keys.
 */
export default function Chart({ height, label, draw }: Props) {
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<number | null>(null);

  // Measured as it mounts, so the first paint already has the chart in it
  const measure = useCallback((el: HTMLDivElement) => {
    setWidth(el.clientWidth);
    const observer = new ResizeObserver(() => setWidth(el.clientWidth));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const { body, points = [] } = width > 0 ? draw(width) : { body: null };
  const point = active === null ? undefined : points[active];
  const below = point !== undefined && point.y < 56;

  function hover(e: React.PointerEvent<SVGSVGElement>) {
    const x = e.clientX - e.currentTarget.getBoundingClientRect().left;
    let nearest = 0;
    points.forEach((p, i) => {
      if (Math.abs(p.x - x) < Math.abs(points[nearest].x - x)) nearest = i;
    });
    setActive(nearest);
  }

  function step(e: React.KeyboardEvent) {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!by) return;
    e.preventDefault();
    setActive((i) =>
      clamp((i ?? points.length - 1) + by, 0, points.length - 1),
    );
  }

  const interactive = points.length > 0;

  return (
    <div ref={measure} className="chart" style={{ minHeight: height }}>
      {width > 0 && (
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={label}
          tabIndex={interactive ? 0 : undefined}
          onPointerMove={interactive ? hover : undefined}
          onPointerLeave={() => setActive(null)}
          onKeyDown={interactive ? step : undefined}
          onBlur={() => setActive(null)}
        >
          {body}
          {point && (
            <circle
              cx={point.x}
              cy={point.y}
              r={5}
              className="chart-dot-last"
            />
          )}
        </svg>
      )}
      {point && (
        <div
          className="chart-tip"
          role="status"
          style={{
            left: clamp(point.x, 70, Math.max(70, width - 70)),
            top: below ? point.y + 14 : point.y - 12,
            transform: `translate(-50%, ${below ? "0" : "-100%"})`,
          }}
        >
          <b>{point.value}</b>
          {point.label}
        </div>
      )}
    </div>
  );
}
