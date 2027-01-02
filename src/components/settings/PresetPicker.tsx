import type { GameSettings, SavedDrill } from "../../types";
import { formatDuration } from "../../lib/format";
import { PRESETS, operationSymbols } from "../../lib/gameLogic";
import { setupKey } from "../../lib/insights";

interface Props {
  settings: GameSettings;
  saved: SavedDrill[];
  onSelect: (settings: GameSettings) => void;
}

const keyOf = (s: GameSettings) => setupKey(s, s.duration);

export default function PresetPicker({ settings, saved, onSelect }: Props) {
  const selected = keyOf(settings);
  const drills = [
    ...PRESETS.map((p) => ({ name: p.label, settings: p.settings })),
    ...saved,
  ];

  return (
    <div
      role="group"
      aria-label="Ready-made drills"
      className="grid grid-cols-2 gap-2 sm:grid-cols-3 min-[1100px]:grid-cols-6"
    >
      {drills.map((d) => (
        <button
          key={keyOf(d.settings)}
          type="button"
          className="preset"
          aria-pressed={keyOf(d.settings) === selected}
          onClick={() => onSelect(d.settings)}
        >
          <b className="truncate">{d.name}</b>
          <small>
            {formatDuration(d.settings.duration)}
            <span className="ml-2.5 tracking-[0.1em]">
              {operationSymbols(d.settings)}
            </span>
          </small>
        </button>
      ))}
    </div>
  );
}
