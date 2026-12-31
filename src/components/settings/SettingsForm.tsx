import { useState } from "react";
import { useNavigate } from "react-router-dom";
import type {
  Drill,
  GameSettings,
  Operation,
  OperationConfig,
} from "../../types";
import {
  DEFAULT_SETTINGS,
  DURATIONS,
  OPERATIONS,
  PRESETS,
  resolvePreset,
} from "../../lib/gameLogic";
import { useGameStore } from "../../hooks/useGameStore";
import OperationSettings from "./OperationSettings";
import PresetLane from "./PresetLane";

// Subtraction reuses addition's ranges, and division reuses multiplication's.
const MIRRORED_BY: Partial<Record<Operation, Operation>> = {
  addition: "subtraction",
  multiplication: "division",
};

export default function SettingsForm({ drills }: { drills: Drill[] | null }) {
  const navigate = useNavigate();
  const { settings: stored, setSettings } = useGameStore();
  const [settings, setLocal] = useState<GameSettings>(stored);
  const canStart = OPERATIONS.some((op) => settings.operations[op].enabled);

  function update(change: Partial<GameSettings>) {
    const next = { ...settings, ...change };
    setLocal({ ...next, preset: resolvePreset(next) });
  }

  function changeOperation(op: Operation, config: OperationConfig) {
    const operations = { ...settings.operations, [op]: config };
    const mirror = MIRRORED_BY[op];
    if (mirror) {
      operations[mirror] = { ...config, enabled: operations[mirror].enabled };
    }
    update({ operations });
  }

  function start() {
    if (!canStart) return;
    setSettings(settings);
    navigate("/game");
  }

  const custom = settings.preset === "custom";

  return (
    <>
      <section aria-label="Presets">
        {PRESETS.map((p) => (
          <PresetLane
            key={p.id}
            id={p.id}
            label={p.label}
            settings={p.settings}
            selected={settings.preset === p.id}
            drills={drills}
            canStart={canStart}
            onSelect={() =>
              setLocal({ ...p.settings, showTimerBar: settings.showTimerBar })
            }
            onStart={start}
          />
        ))}
        <PresetLane
          id="custom"
          label="Custom"
          settings={custom ? settings : undefined}
          selected={custom}
          drills={drills}
          canStart={canStart}
          onStart={start}
        />
      </section>

      <section
        aria-label="Adjust this drill"
        className="flex flex-wrap gap-x-11 gap-y-6 min-[901px]:px-[18px]"
      >
        <div className="grid gap-x-10 gap-y-3 min-[1080px]:grid-cols-[auto_auto]">
          {OPERATIONS.map((op) => (
            <OperationSettings
              key={op}
              operation={op}
              config={settings.operations[op]}
              onChange={changeOperation}
            />
          ))}
        </div>
        <div className="flex w-full flex-wrap items-center gap-x-10 gap-y-3">
          <div role="group" aria-label="Duration in seconds">
            <span className="mr-3 block text-muted sm:inline">Seconds</span>
            {DURATIONS.map((seconds) => (
              <button
                key={seconds}
                type="button"
                className="duration"
                aria-pressed={settings.duration === seconds}
                onClick={() => update({ duration: seconds })}
              >
                {seconds}
              </button>
            ))}
          </div>
          <button
            type="button"
            role="switch"
            className="switch"
            aria-checked={settings.showTimerBar}
            onClick={() =>
              setLocal({ ...settings, showTimerBar: !settings.showTimerBar })
            }
          >
            <i />
            Timer bar
          </button>
          <button
            type="button"
            className="btn-link"
            onClick={() => setLocal(DEFAULT_SETTINGS)}
          >
            Reset
          </button>
        </div>
      </section>
    </>
  );
}
