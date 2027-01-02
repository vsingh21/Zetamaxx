import { create } from "zustand";
import { DEFAULT_GOAL, GOALS } from "../lib/activity";
import { packDrill, unpackDrills } from "../lib/savedDrills";
import { fetchMetadata, supabase, updateMetadata } from "../lib/supabase";
import type { SavedDrill } from "../types";
import { GUEST } from "./useDrills";

interface Preferences {
  userId: string | null;
  goal: number; // minutes a day, 0 = no goal
  saved: SavedDrill[];
  /** Set when a change couldn't be stored, and has been undone. */
  failed: boolean;
  /** Switches to another person's, or to the browser's own without an account. */
  open: (userId: string | null) => Promise<void>;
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

// Without an account they are kept in the browser, in the same form as the
// account's metadata.
const GUEST_KEY = "guest-preferences";

function readGuest(): Record<string, unknown> {
  try {
    return JSON.parse(localStorage.getItem(GUEST_KEY) ?? "{}");
  } catch {
    return {};
  }
}

function storeGuest(metadata: Record<string, unknown> | null) {
  try {
    if (metadata) localStorage.setItem(GUEST_KEY, JSON.stringify(metadata));
    else localStorage.removeItem(GUEST_KEY);
  } catch {
    // Storage can be blocked; they then last until the page is closed
  }
}

/** Gives a new account what was chosen before signing up. */
async function bringGuest(
  metadata: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const guest = readGuest();
  const isNew =
    metadata.daily_goal === undefined && metadata.saved_drills === undefined;
  if (isNew && Object.keys(guest).length > 0) {
    await updateMetadata(guest);
    metadata = { ...metadata, ...guest };
  }
  storeGuest(null);
  return metadata;
}

export const usePreferences = create<Preferences>((set, get) => ({
  userId: null,
  goal: DEFAULT_GOAL,
  saved: [],
  failed: false,

  async open(userId) {
    set({ userId, failed: false });
    if (userId === GUEST) {
      set(parse(readGuest()));
      return;
    }
    // The copy kept with the session is instant, but misses any changes made
    // on another device.
    const { data } = await supabase.auth.getSession();
    if (get().userId !== userId) return;
    set(parse(data.session?.user.user_metadata ?? {}));
    if (!data.session) return;
    try {
      const metadata = await bringGuest(await fetchMetadata());
      if (get().userId === userId) set(parse(metadata));
    } catch {
      // Offline, so the session's copy stays in use
    }
  },

  async setGoal(goal) {
    const before = get().goal;
    set({ goal, failed: false });
    if (get().userId === GUEST) {
      storeGuest({ ...readGuest(), daily_goal: goal });
      return;
    }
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
    if (get().userId === GUEST) {
      storeGuest({
        ...readGuest(),
        saved_drills: get().saved.map(packDrill),
      });
      return;
    }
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
