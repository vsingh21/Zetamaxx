export default function Logo({ size = 26 }: { size?: number }) {
  return (
    <svg
      viewBox="0 0 32 32"
      width={size}
      height={size}
      aria-hidden="true"
      className="flex-none"
    >
      <rect width="32" height="32" rx="7" fill="var(--accent)" />
      <path d="M6 6h20v5L13 22h13v4H6v-5l13-11H6z" fill="var(--bg)" />
    </svg>
  );
}
