import { create } from "zustand";
import { DEFAULT_GOAL, GOALS } from "../lib/activity";
import { packDrill, unpackDrills } from "../lib/savedDrills";
import { fetchMetadata, supabase, updateMetadata } from "../lib/supabase";
import type { SavedDrill } from "../types";

interface Preferences {
  goal: number; // minutes a day, 0 = no goal
  saved: SavedDrill[];
  /** Set when a change couldn't be stored, and has been undone. */
  failed: boolean;
  /** Reads them for whoever is signed in. */
  refresh: () => Promise<void>;
  setGoal: (goal: number) => Promise<void>;
  changeSaved: (change: (saved: SavedDrill[]) => SavedDrill[]) => Promise<void>;
}

function parse(metadata: Record<string, unknown>) {
  const goal = metadata.daily_goal as number;
  return {
    goal: GOALS.includes(goal) ? goal : DEFAULT_GOAL,
    saved: unpackDrills(metadata.saved_drills),
  };
}

export const usePreferences = create<Preferences>((set, get) => ({
  goal: DEFAULT_GOAL,
  saved: [],
  failed: false,

  async refresh() {
    // The copy kept with the session is instant, but misses any changes made
    // on another device.
    const { data } = await supabase.auth.getSession();
    set(parse(data.session?.user.user_metadata ?? {}));
    if (!data.session) return;
    try {
      set(parse(await fetchMetadata()));
    } catch {
      // Offline, so the session's copy stays in use
    }
  },

  async setGoal(goal) {
    const before = get().goal;
    set({ goal, failed: false });
    try {
      await updateMetadata({ daily_goal: goal });
    } catch (error) {
      console.error("Failed to save the goal:", error);
      set({ goal: before, failed: true });
    }
  },

  async changeSaved(change) {
    const before = get().saved;
    set({ saved: change(before), failed: false });
    try {
      // Applied to the latest list, which may have changed on another device
      const latest = unpackDrills((await fetchMetadata()).saved_drills);
      const saved = change(latest);
      await updateMetadata({ saved_drills: saved.map(packDrill) });
      set({ saved });
    } catch (error) {
      console.error("Failed to save your drills:", error);
      set({ saved: before, failed: true });
    }
  },
}));
