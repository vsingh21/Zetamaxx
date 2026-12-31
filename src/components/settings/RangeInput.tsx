import { useState } from "react";

interface Props {
  label: string;
  value: number;
  min: number;
  onChange: (value: number) => void;
}

/** A number field that can be emptied while typing; it refills on blur. */
export default function RangeInput({ label, value, min, onChange }: Props) {
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <input
      type="number"
      inputMode="numeric"
      className="range-input"
      aria-label={label}
      min={min}
      value={draft ?? value}
      onChange={(e) => {
        setDraft(e.target.value);
        const next = parseInt(e.target.value, 10);
        if (!isNaN(next)) onChange(Math.max(min, next));
      }}
      onBlur={() => setDraft(null)}
    />
  );
}
