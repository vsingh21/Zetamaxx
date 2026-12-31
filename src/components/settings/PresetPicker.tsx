import type { GameSettings } from "../../types";
import { formatDuration } from "../../lib/format";
import { PRESETS, operationSymbols } from "../../lib/gameLogic";

interface Props {
  selected: string; // preset id, or "custom" for none of them
  onSelect: (settings: GameSettings) => void;
}

export default function PresetPicker({ selected, onSelect }: Props) {
  return (
    <div
      role="group"
      aria-label="Ready-made drills"
      className="grid grid-cols-2 gap-2 sm:grid-cols-3 min-[901px]:grid-cols-5"
    >
      {PRESETS.map((p) => (
        <button
          key={p.id}
          type="button"
          className="preset"
          aria-pressed={selected === p.id}
          onClick={() => onSelect(p.settings)}
        >
          <b>{p.label}</b>
          <small>
            {formatDuration(p.settings.duration)}
            <span className="ml-2.5 tracking-[0.1em]">
              {operationSymbols(p.settings)}
            </span>
          </small>
        </button>
      ))}
    </div>
  );
}
