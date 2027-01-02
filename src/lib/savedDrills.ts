import type {
  GameSettings,
  Operation,
  OperationConfig,
  SavedDrill,
} from "../types";
import {
  DEFAULT_SETTINGS,
  OPERATIONS,
  presetLabel,
  resolvePreset,
} from "./gameLogic";
import { setupKey } from "./insights";

// Mirrored by ios/Zetamaxx/Core/Preferences.swift.

// Saved drills are kept in the account's metadata, which is sent along with
// every request, so they are few and stored compactly.
export const MAX_SAVED = 8;
export const MAX_NAME = 24;

export interface PackedDrill {
  name: string;
  seconds: number;
  focus?: boolean;
  /** min1, max1, min2, max2 for each operation that is on. */
  ops: Partial<Record<Operation, number[]>>;
}

export const packDrill = ({ name, settings }: SavedDrill): PackedDrill => ({
  name,
  seconds: settings.duration,
  ...(settings.focus && { focus: true }),
  ops: Object.fromEntries(
    OPERATIONS.filter((op) => settings.operations[op].enabled).map((op) => {
      const c = settings.operations[op];
      return [op, [c.min1, c.max1, c.min2, c.max2]];
    }),
  ),
});

function unpack(value: unknown): SavedDrill | null {
  const { name, seconds, focus, ops } = (value ?? {}) as Partial<PackedDrill>;
  if (typeof name !== "string" || !name || !Number.isInteger(seconds))
    return null;
  let on = 0;
  const operations = Object.fromEntries(
    OPERATIONS.map((op): [Operation, OperationConfig] => {
      const range = ops?.[op];
      if (
        !Array.isArray(range) ||
        range.length !== 4 ||
        !range.every(Number.isInteger)
      )
        return [op, { ...DEFAULT_SETTINGS.operations[op], enabled: false }];
      on++;
      const [min1, max1, min2, max2] = range;
      return [op, { enabled: true, min1, max1, min2, max2 }];
    }),
  ) as Record<Operation, OperationConfig>;
  if (on === 0) return null;
  const settings = {
    duration: seconds!,
    preset: "custom",
    operations,
    ...(focus === true && { focus: true }),
  };
  return { name, settings: { ...settings, preset: resolvePreset(settings) } };
}

/** Reads saved drills, leaving out any that don't make sense. */
export const unpackDrills = (value: unknown): SavedDrill[] =>
  Array.isArray(value)
    ? value.flatMap((v) => unpack(v) ?? []).slice(0, MAX_SAVED)
    : [];

const keyOf = (d: SavedDrill) => setupKey(d.settings, d.settings.duration);

export const withoutDrill = (saved: SavedDrill[], drill: SavedDrill) =>
  saved.filter((s) => keyOf(s) !== keyOf(drill));

/** Adds a drill, or renames it if the same setup is already there. */
export const withDrill = (saved: SavedDrill[], drill: SavedDrill) => {
  const same = (s: SavedDrill) => keyOf(s) === keyOf(drill);
  return saved.some(same)
    ? saved.map((s) => (same(s) ? drill : s))
    : [...saved, drill];
};

/** What the user calls these settings, or the preset's name. */
export function drillName(settings: GameSettings, saved: SavedDrill[]): string {
  const key = setupKey(settings, settings.duration);
  return (
    saved.find((s) => keyOf(s) === key)?.name ?? presetLabel(settings.preset)
  );
}
