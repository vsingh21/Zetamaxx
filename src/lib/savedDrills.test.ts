import { describe, expect, it } from "vitest";
import type { SavedDrill } from "../types";
import { DEFAULT_SETTINGS } from "./gameLogic";
import { setupKey } from "./insights";
import {
  MAX_SAVED,
  drillName,
  packDrill,
  unpackDrills,
  withDrill,
  withoutDrill,
} from "./savedDrills";

const { operations } = DEFAULT_SETTINGS;
const mine: SavedDrill = {
  name: "Long division",
  settings: {
    duration: 90,
    preset: "custom",
    focus: true,
    operations: {
      addition: { ...operations.addition, enabled: false },
      subtraction: { ...operations.subtraction, enabled: false },
      multiplication: { ...operations.multiplication, enabled: false },
      division: { enabled: true, min1: 3, max1: 9, min2: 20, max2: 300 },
    },
  },
};
const other: SavedDrill = {
  name: "Other",
  settings: { ...mine.settings, duration: 60 },
};

describe("packDrill and unpackDrills", () => {
  it("bring a drill back as it was", () => {
    const stored = JSON.parse(JSON.stringify([packDrill(mine)]));
    expect(stored).toEqual([
      {
        name: "Long division",
        seconds: 90,
        focus: true,
        ops: { division: [3, 9, 20, 300] },
      },
    ]);
    expect(unpackDrills(stored)).toEqual([mine]);
  });

  it("leave out anything that isn't a drill", () => {
    expect(unpackDrills(undefined)).toEqual([]);
    expect(unpackDrills("nonsense")).toEqual([]);
    expect(
      unpackDrills([
        null,
        {},
        { name: "No problems", seconds: 60, ops: {} },
        { name: "Bad range", seconds: 60, ops: { addition: [1, 2, "3", 4] } },
        packDrill(other),
      ]),
    ).toEqual([other]);
    expect(unpackDrills(Array(20).fill(packDrill(mine)))).toHaveLength(
      MAX_SAVED,
    );
  });
});

describe("changing the list", () => {
  it("adds, renames and removes by setup", () => {
    const both = withDrill([mine], other);
    expect(both).toEqual([mine, other]);
    const renamed = withDrill(both, { ...mine, name: "New name" });
    expect(renamed.map((d) => d.name)).toEqual(["New name", "Other"]);
    expect(withoutDrill(renamed, mine)).toEqual([other]);
  });
});

describe("drillName", () => {
  it("prefers the saved name over the preset's", () => {
    expect(drillName(mine.settings, [mine])).toBe("Long division");
    expect(drillName(mine.settings, [])).toBe("Custom");
    expect(drillName(DEFAULT_SETTINGS, [mine])).toBe("Default");
  });
});

describe("setupKey", () => {
  it("keeps a focused drill apart from a random one", () => {
    const random = { ...mine.settings, focus: undefined };
    expect(setupKey(random, 90)).not.toBe(setupKey(mine.settings, 90));
  });
});
