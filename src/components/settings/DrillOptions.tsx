import type { ReactNode } from "react";
import type { GameSettings, Operation, OperationConfig } from "../../types";
import { useGraph, usePace } from "../../hooks/useDisplay";
import { formatShortDuration } from "../../lib/format";
import {
  DURATIONS,
  OPERATIONS,
  OPERATION_SYMBOLS,
  operationLabel,
} from "../../lib/gameLogic";
import RangeInput from "./RangeInput";

// Each pair shares its number ranges, because the second operation is made by
// reversing the first.
const PAIRS: [Operation, Operation][] = [
  ["addition", "subtraction"],
  ["multiplication", "division"],
];

interface Props {
  settings: GameSettings;
  onChange: (change: Partial<GameSettings>) => void;
}

export default function DrillOptions({ settings, onChange }: Props) {
  const { operations } = settings;
  const graph = useGraph();
  const pace = usePace();
  const activePairs = PAIRS.filter((pair) =>
    pair.some((op) => operations[op].enabled),
  );

  function setRange(pair: Operation[], change: Partial<OperationConfig>) {
    const next = { ...operations };
    for (const op of pair) next[op] = { ...next[op], ...change };
    onChange({ operations: next });
  }

  return (
    <div className="grid grid-cols-1 gap-6">
      <Option label="Time">
        <div role="group" aria-label="Time" className="flex flex-wrap gap-1.5">
          {DURATIONS.map((seconds) => (
            <button
              key={seconds}
              type="button"
              className="chip tabular-nums"
              aria-pressed={settings.duration === seconds}
              onClick={() => onChange({ duration: seconds })}
            >
              {formatShortDuration(seconds)}
            </button>
          ))}
        </div>
      </Option>

      <Option label="Problems">
        <div
          role="group"
          aria-label="Problems"
          className="flex flex-wrap gap-1.5"
        >
          {OPERATIONS.map((op) => (
            <button
              key={op}
              type="button"
              className="chip"
              aria-pressed={operations[op].enabled}
              onClick={() =>
                onChange({
                  operations: {
                    ...operations,
                    [op]: {
                      ...operations[op],
                      enabled: !operations[op].enabled,
                    },
                  },
                })
              }
            >
              <b aria-hidden="true" className="mr-2">
                {OPERATION_SYMBOLS[op]}
              </b>
              {operationLabel(op)}
            </button>
          ))}
        </div>
      </Option>

      {activePairs.length > 0 && (
        <Option label="Numbers">
          <div className="grid w-full grid-cols-1 gap-2">
            {activePairs.map((pair) => (
              <PairRange
                key={pair[0]}
                pair={pair}
                operations={operations}
                onChange={(change) => setRange(pair, change)}
              />
            ))}
          </div>
        </Option>
      )}

      <Option label="Mix">
        <div role="group" aria-label="Mix" className="flex flex-wrap gap-1.5">
          <button
            type="button"
            className="chip"
            aria-pressed={!settings.focus}
            onClick={() => onChange({ focus: undefined })}
          >
            Random
          </button>
          <button
            type="button"
            className="chip"
            aria-pressed={!!settings.focus}
            onClick={() => onChange({ focus: true })}
          >
            More of my weak spots
          </button>
        </div>
      </Option>

      <Option label="Show">
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <Switch on={graph.shown} onToggle={graph.toggle}>
            Answer graph
          </Switch>
          <Switch on={pace.shown} onToggle={pace.toggle}>
            Pace against my best
          </Switch>
        </div>
      </Option>
    </div>
  );
}

function Switch({
  on,
  onToggle,
  children,
}: {
  on: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="switch"
      className="switch"
      aria-checked={on}
      onClick={onToggle}
    >
      <i />
      {children}
    </button>
  );
}

function Option({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-x-6 gap-y-1.5 sm:grid-cols-[84px_minmax(0,1fr)]">
      <span className="text-muted sm:pt-[5px]">{label}</span>
      <div className="flex min-h-[36px] min-w-0 items-center">{children}</div>
    </div>
  );
}

function PairRange({
  pair,
  operations,
  onChange,
}: {
  pair: Operation[];
  operations: GameSettings["operations"];
  onChange: (change: Partial<OperationConfig>) => void;
}) {
  const range = operations[pair[0]];
  const enabled = pair.filter((op) => operations[op].enabled);
  const name = enabled.map(operationLabel).join(" and ");
  // The first factor becomes the divisor in division, so it can't be 0.
  const firstMin = pair[0] === "multiplication" ? 1 : 0;

  return (
    <div
      role="group"
      aria-label={`${name} numbers`}
      className="flex w-full items-center gap-1 whitespace-nowrap text-muted sm:gap-2"
    >
      <b
        aria-hidden="true"
        className="w-7 shrink-0 tracking-[0.1em] text-ink sm:w-10 sm:tracking-[0.15em]"
      >
        {enabled.map((op) => OPERATION_SYMBOLS[op]).join("")}
      </b>
      <RangeInput
        label={`${name}, first number from`}
        value={range.min1}
        min={firstMin}
        onChange={(min1) => onChange({ min1 })}
      />
      to
      <RangeInput
        label={`${name}, first number to`}
        value={range.max1}
        min={firstMin}
        onChange={(max1) => onChange({ max1 })}
      />
      <span className="sm:mx-1.5">and</span>
      <RangeInput
        label={`${name}, second number from`}
        value={range.min2}
        min={0}
        onChange={(min2) => onChange({ min2 })}
      />
      to
      <RangeInput
        label={`${name}, second number to`}
        value={range.max2}
        min={0}
        onChange={(max2) => onChange({ max2 })}
      />
    </div>
  );
}
