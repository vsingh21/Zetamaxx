import type { Operation, OperationConfig } from "../../types";
import { OPERATION_SYMBOLS, operationLabel } from "../../lib/gameLogic";
import RangeInput from "./RangeInput";

const REVERSE_OF: Partial<Record<Operation, string>> = {
  subtraction: "Addition in reverse",
  division: "Multiplication in reverse",
};

interface Props {
  operation: Operation;
  config: OperationConfig;
  onChange: (op: Operation, config: OperationConfig) => void;
}

export default function OperationSettings({
  operation,
  config,
  onChange,
}: Props) {
  const name = operationLabel(operation);
  const reverse = REVERSE_OF[operation];

  function range(which: "first" | "second") {
    const [lo, hi] =
      which === "first"
        ? (["min1", "max1"] as const)
        : (["min2", "max2"] as const);
    // The first factor becomes the divisor in division, so it can't be 0.
    const min = operation === "multiplication" && which === "first" ? 1 : 0;
    return (
      <span className="whitespace-nowrap">
        <RangeInput
          label={`${name}, ${which} number from`}
          value={config[lo]}
          min={min}
          onChange={(v) => onChange(operation, { ...config, [lo]: v })}
        />
        <span className="mx-1.5 text-muted">to</span>
        <RangeInput
          label={`${name}, ${which} number to`}
          value={config[hi]}
          min={min}
          onChange={(v) => onChange(operation, { ...config, [hi]: v })}
        />
      </span>
    );
  }

  return (
    <div className="flex min-h-[34px] flex-wrap items-center gap-x-[18px] gap-y-1">
      <label className="check sm:min-w-[152px]">
        <input
          type="checkbox"
          checked={config.enabled}
          onChange={() =>
            onChange(operation, { ...config, enabled: !config.enabled })
          }
        />
        <b aria-hidden="true">{OPERATION_SYMBOLS[operation]}</b>
        {name}
      </label>
      {reverse ? (
        <span className="pl-[26px] text-muted sm:pl-0">{reverse}</span>
      ) : (
        <span className="inline-flex items-center gap-1.5 pl-[26px] sm:gap-2 sm:pl-0">
          {range("first")}
          <b>{OPERATION_SYMBOLS[operation]}</b>
          {range("second")}
        </span>
      )}
    </div>
  );
}
