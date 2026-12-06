"use client";

import { BellRing } from "lucide-react";

import { Combobox } from "@/components/ui/combobox";
import { Input } from "@/components/ui/input";
import { plural } from "@/lib/packSelling";
import { cn } from "@/lib/utils";

/**
 * Critical level: the amount at (or below) which a medicine is flagged as critical, and the unit
 * that amount is counted in. Presentational: the form that owns it keeps the values.
 */
export function CriticalLevelPanel({
  amount,
  onAmountChange,
  unit,
  onUnitChange,
  packLabel,
  looseLabel,
  inputClassName,
  labelClassName,
  disabled = false,
}: {
  amount: string;
  onAmountChange: (value: string) => void;
  unit: "pack" | "loose";
  onUnitChange: (value: "pack" | "loose") => void;
  /** Display name of the pack unit, e.g. "Packet (pkt)". */
  packLabel: string;
  /** Display name of the loose unit, e.g. "Tablet"; empty when the medicine is not sold loose. */
  looseLabel: string;
  inputClassName?: string;
  labelClassName?: string;
  disabled?: boolean;
}) {
  const label = labelClassName ?? "mb-1.5 text-[11px] font-semibold text-white/70";
  const control = inputClassName ?? "h-10 border-white/10 bg-white/4 text-sm";
  const options = [{ value: "pack", label: packLabel }, ...(looseLabel ? [{ value: "loose", label: looseLabel }] : [])];
  const active = unit === "loose" && looseLabel ? "loose" : "pack";
  const n = Number(amount);
  const wordSource = active === "loose" ? looseLabel : packLabel;
  const word = wordSource.replace(/\s*\(.*\)\s*$/, "").toLowerCase();

  return (
    <div
      className={cn(
        "rounded-2xl border p-4 transition-colors",
        amount !== "" ? "border-rose-300/35 bg-[linear-gradient(135deg,rgba(244,63,94,0.12),rgba(251,146,60,0.06)_60%,rgba(10,8,40,0.5))]" : "border-white/12 bg-white/[0.03]",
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
            value={active}
            onChange={(v) => onUnitChange(v === "loose" ? "loose" : "pack")}
            options={options}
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
