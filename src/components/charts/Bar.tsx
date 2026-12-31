interface Props {
  x: number;
  y: number;
  width: number;
  height: number;
  className: string;
}

/** A bar with rounded top corners and a square base. */
export default function Bar({ x, y, width, height, className }: Props) {
  if (height <= 0 || width <= 0) return null;
  const r = Math.min(3, width / 2, height);
  return (
    <path
      className={className}
      d={`M${x} ${y + height}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + width - r}Q${x + width} ${y} ${x + width} ${y + r}V${y + height}Z`}
    />
  );
}
