import { create } from "zustand";

const KEY = "showGraph";

function load(): boolean {
  try {
    return localStorage.getItem(KEY) !== "false";
  } catch {
    return true;
  }
}

/** Whether the answer graph is drawn during a drill. Remembered on this device. */
export const useGraph = create<{ shown: boolean; toggle: () => void }>(
  (set, get) => ({
    shown: load(),
    toggle: () => {
      const shown = !get().shown;
      try {
        localStorage.setItem(KEY, String(shown));
      } catch {
        // Storage can be blocked; the choice still applies for this visit.
      }
      set({ shown });
    },
  }),
);
