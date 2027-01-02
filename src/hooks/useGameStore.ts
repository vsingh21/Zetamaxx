import { create } from "zustand";
import type { GameSettings } from "../types";
import { DEFAULT_SETTINGS } from "../lib/gameLogic";

interface GameStore {
  /** What Start and "Go again" play. */
  settings: GameSettings;
  setSettings: (s: GameSettings) => void;
}

export const useGameStore = create<GameStore>((set) => ({
  settings: DEFAULT_SETTINGS,
  setSettings: (settings) => set({ settings }),
}));
