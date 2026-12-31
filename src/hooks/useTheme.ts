import { create } from "zustand";

type Theme = "dark" | "light";

function apply(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  // Match a phone's browser bar to the page, whichever palette is on
  const bg = getComputedStyle(document.documentElement).getPropertyValue(
    "--bg",
  );
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", bg.trim());
}

// index.html has already set the saved theme by the time this runs.
const initial: Theme =
  document.documentElement.dataset.theme === "light" ? "light" : "dark";
apply(initial);

export const useTheme = create<{ theme: Theme; toggle: () => void }>(
  (set, get) => ({
    theme: initial,
    toggle: () => {
      const theme = get().theme === "dark" ? "light" : "dark";
      apply(theme);
      try {
        localStorage.setItem("theme", theme);
      } catch {
        // Storage can be blocked; the theme still applies for this visit.
      }
      set({ theme });
    },
  }),
);
