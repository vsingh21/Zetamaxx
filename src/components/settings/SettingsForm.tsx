import { useState } from "react";
import { useNavigate } from "react-router-dom";
import type { Drill, GameSettings } from "../../types";
import { DEFAULT_SETTINGS, resolvePreset } from "../../lib/gameLogic";
import { useGameStore } from "../../hooks/useGameStore";
import { usePreferences } from "../../hooks/usePreferences";
import DrillOptions from "./DrillOptions";
import PresetPicker from "./PresetPicker";
import StartPanel from "./StartPanel";

export default function SettingsForm({ drills }: { drills: Drill[] | null }) {
  const navigate = useNavigate();
  const saved = usePreferences((s) => s.saved);
  const { settings: stored, setSettings } = useGameStore();
  const [settings, setLocal] = useState<GameSettings>(stored);
  // Where "Undo changes" goes back to
  const [base, setBase] = useState<GameSettings>(
    stored.preset === "custom" ? DEFAULT_SETTINGS : stored,
  );

  function select(drill: GameSettings) {
    setBase(drill);
    setLocal(drill);
  }

  function change(changes: Partial<GameSettings>) {
    const next = { ...settings, ...changes };
    setLocal({ ...next, preset: resolvePreset(next) });
  }

  function start() {
    setSettings(settings);
    navigate("/game");
  }

  return (
    <div className="grid grid-cols-1 gap-4">
      <PresetPicker settings={settings} saved={saved} onSelect={select} />
      <div className="panel grid grid-cols-1 gap-x-14 gap-y-8 min-[901px]:grid-cols-[minmax(0,1fr)_300px]">
        {/* First on phones, so Start is in reach without scrolling */}
        <div className="grid min-[901px]:order-2">
          <StartPanel
            settings={settings}
            drills={drills}
            onStart={start}
            onUndo={() => setLocal(base)}
          />
        </div>
        <section aria-label="Adjust this drill">
          <DrillOptions settings={settings} onChange={change} />
        </section>
      </div>
    </div>
  );
}
