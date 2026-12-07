"use client";

import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

const TONES = {
  violet: { box: "border-violet-300/30 bg-violet-400/10", icon: "text-violet-200" },
  emerald: { box: "border-emerald-300/30 bg-emerald-400/10", icon: "text-emerald-200" },
  amber: { box: "border-amber-300/30 bg-amber-400/10", icon: "text-amber-200" },
  sky: { box: "border-sky-300/30 bg-sky-400/10", icon: "text-sky-200" },
  rose: { box: "border-rose-300/30 bg-rose-400/10", icon: "text-rose-200" },
} as const;

/** Compact figure tile used across the pharmacist screens. */
export function StatTile({
  icon: Icon,
  label,
  value,
  hint,
  tone = "violet",
}: {
  icon: LucideIcon;
  label: string;
  value: ReactNode;
  hint?: string;
  tone?: keyof typeof TONES;
}) {
  return (
    <div className={cn("rounded-2xl border px-4 py-3.5", TONES[tone].box)}>
      <p className="flex items-center gap-1.5 text-[0.62rem] font-bold uppercase tracking-[0.16em] text-white/60">
        <Icon className={cn("size-3.5", TONES[tone].icon)} />
        {label}
      </p>
      <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-white">{value}</p>
      {hint ? <p className="mt-0.5 text-xs text-white/50">{hint}</p> : null}
    </div>
  );
}
