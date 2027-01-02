import { create, type StoreApi, type UseBoundStore } from "zustand";

type Switch = UseBoundStore<StoreApi<{ shown: boolean; toggle: () => void }>>;

/** An on/off choice, on to begin with and remembered on this device. */
function createSwitch(key: string): Switch {
  function load(): boolean {
    try {
      return localStorage.getItem(key) !== "false";
    } catch {
      return true;
    }
  }

  return create((set, get) => ({
    shown: load(),
    toggle: () => {
      const shown = !get().shown;
      try {
        localStorage.setItem(key, String(shown));
      } catch {
        // Storage can be blocked; the choice still applies for this visit.
      }
      set({ shown });
    },
  }));
}

/** Whether the answer graph is drawn during a drill. */
export const useGraph = createSwitch("showGraph");

/** Whether a drill shows how far ahead of your best you are. */
export const usePace = createSwitch("showPace");
