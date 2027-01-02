export const formatDay = (d: Date) =>
  d.toLocaleDateString("en-US", { month: "short", day: "numeric" });

export const formatTime = (d: Date) =>
  d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

/** "today at 6:38 PM", "yesterday at …" or "on Dec 28 at …" */
export function formatWhen(d: Date, now: Date): string {
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const day =
    d.toDateString() === now.toDateString()
      ? "today"
      : d.toDateString() === yesterday.toDateString()
        ? "yesterday"
        : `on ${formatDay(d)}`;
  return `${day} at ${formatTime(d)}`;
}

export function formatDuration(seconds: number): string {
  if (seconds < 60 || seconds % 60 !== 0) return `${seconds} seconds`;
  const minutes = seconds / 60;
  return `${minutes} minute${minutes === 1 ? "" : "s"}`;
}

/** "30 s", "90 s", "2 min" */
export const formatShortDuration = (seconds: number) =>
  seconds < 60 || seconds % 60 !== 0 ? `${seconds} s` : `${seconds / 60} min`;

/** "3", or "2.5" when it isn't a whole number of minutes */
export const formatMinutes = (seconds: number) =>
  String(Math.round(seconds / 6) / 10);
