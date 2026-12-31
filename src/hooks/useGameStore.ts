import { create } from "zustand";
import type { GameSettings, ProblemAttempt } from "../types";
import { DEFAULT_SETTINGS } from "../lib/gameLogic";

export interface LastResult {
  settings: GameSettings;
  attempts: ProblemAttempt[];
  startedAt: string; // ISO
}

type SaveStatus = "idle" | "saving" | "saved" | "error";

interface GameStore {
  settings: GameSettings;
  setSettings: (s: GameSettings) => void;
  // Result passed from game → results page. Its save status lives here too, so
  // coming back to the page doesn't save the same drill twice.
  lastResult: LastResult | null;
  saveStatus: SaveStatus;
  setLastResult: (result: LastResult) => void;
  setSaveStatus: (status: SaveStatus) => void;
}

export const useGameStore = create<GameStore>((set) => ({
  settings: DEFAULT_SETTINGS,
  setSettings: (settings) => set({ settings }),
  lastResult: null,
  saveStatus: "idle",
  setLastResult: (lastResult) => set({ lastResult, saveStatus: "idle" }),
  setSaveStatus: (saveStatus) => set({ saveStatus }),
}));
