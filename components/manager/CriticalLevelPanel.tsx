"use client";

import { BellRing } from "lucide-react";

import { Combobox } from "@/components/ui/combobox";
import { Input } from "@/components/ui/input";
import { ALL_UNIT_OPTIONS, plural } from "@/lib/packSelling";
import { cn } from "@/lib/utils";

/**
 * Critical level: the amount at (or below) which a medicine is flagged as critical, and the unit
 * that amount is counted in. The unit list holds every medicine unit and every loose unit.
 * Presentational: the form that owns it keeps the values.
 */
export function CriticalLevelPanel({
  amount,
  onAmountChange,
  unit,
  onUnitChange,
  inputClassName,
  labelClassName,
  disabled = false,
}: {
  amount: string;
  onAmountChange: (value: string) => void;
  /** Unit value to show as chosen (the medicine's own unit when none was picked). */
  unit: string;
  onUnitChange: (value: string) => void;
  inputClassName?: string;
  labelClassName?: string;
  disabled?: boolean;
}) {
  const label = labelClassName ?? "mb-1.5 text-[11px] font-semibold text-white/70";
  const control = inputClassName ?? "h-10 border-white/10 bg-white/4 text-sm";
  const n = Number(amount);
  const chosen = ALL_UNIT_OPTIONS.find((o) => o.value === unit);
  const word = (chosen?.label ?? unit ?? "").replace(/\s*\(.*\)\s*$/, "").toLowerCase();

  return (
    <div
      className={cn(
        "rounded-2xl border p-4 transition-colors",
        amount !== "" ? "border-rose-300/35 bg-[linear-gradient(135deg,rgba(244,63,94,0.12),rgba(251,146,60,0.06)_60%,rgb(var(--base-panel-rgb)/0.5))]" : "border-white/12 bg-white/[0.03]",
      )}
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-xl border",
            amount !== "" ? "border-rose-300/40 bg-rose-400/18 text-rose-100" : "border-white/15 bg-white/8 text-white/55",
          )}
        >
          <BellRing className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-white">Critical level</p>
          <p className="text-xs leading-snug text-white/60">Flag this medicine as critical when stock falls to this amount.</p>
        </div>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div>
          <p className={label}>Critical amount</p>
          <Input
            type="number"
            min={0}
            step={1}
            inputMode="numeric"
            placeholder="e.g. 5"
            value={amount}
            disabled={disabled}
            onChange={(e) => onAmountChange(e.target.value)}
            className={control}
          />
        </div>
        <div>
          <p className={label}>Counted in</p>
          <Combobox
            value={unit}
            onChange={onUnitChange}
            options={ALL_UNIT_OPTIONS}
            placeholder="Choose a unit"
            searchPlaceholder="Search units…"
            disabled={disabled}
            className={control}
            fullLabels
          />
        </div>
      </div>

      {amount !== "" && Number.isFinite(n) ? (
        <p className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-rose-300/30 bg-rose-400/12 px-2.5 py-1 text-xs font-semibold text-rose-100">
          <BellRing className="size-3" />
          Critical at {n} {plural(word, n)} or fewer
        </p>
      ) : null}
    </div>
  );
}
