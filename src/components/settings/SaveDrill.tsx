import { useState, type FormEvent } from "react";
import { usePreferences } from "../../hooks/usePreferences";
import { MAX_NAME, MAX_SAVED, withDrill } from "../../lib/savedDrills";
import type { GameSettings } from "../../types";

/** Names a custom drill and keeps it with the ready-made ones. */
export default function SaveDrill({ settings }: { settings: GameSettings }) {
  const { saved, changeSaved } = usePreferences();
  const [name, setName] = useState<string | null>(null); // null = not asked yet

  if (saved.length >= MAX_SAVED)
    return (
      <p className="text-sm text-muted">
        You have {MAX_SAVED} saved drills, the most there can be. Delete one to
        save this.
      </p>
    );

  if (name === null)
    return (
      <button
        type="button"
        className="btn-link btn-link-strong"
        onClick={() => setName("")}
      >
        Save this drill
      </button>
    );

  function submit(e: FormEvent) {
    e.preventDefault();
    const chosen = name?.trim();
    if (chosen)
      changeSaved((list) => withDrill(list, { name: chosen, settings }));
  }

  return (
    <form onSubmit={submit} className="flex gap-2">
      <input
        autoFocus
        className="text-field min-w-0 !py-1.5"
        aria-label="Name for this drill"
        placeholder="Name"
        maxLength={MAX_NAME}
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => e.key === "Escape" && setName(null)}
      />
      <button type="submit" className="chip" disabled={!name.trim()}>
        Save
      </button>
    </form>
  );
}
