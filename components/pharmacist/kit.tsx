"use client";

import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

const TONES = {
  violet: { box: "tint-teal", icon: "text-white" },
  emerald: { box: "tint-emerald", icon: "text-white" },
  amber: { box: "tint-amber", icon: "text-white" },
  sky: { box: "tint-sky", icon: "text-white" },
  rose: { box: "tint-rose", icon: "text-white" },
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
    <div className={cn("stat-tile rounded-2xl border px-4 py-3.5", TONES[tone].box)}>
      <p className="flex items-center gap-1.5 text-[0.62rem] font-bold uppercase tracking-[0.16em] text-white/90">
        <Icon className={cn("size-3.5", TONES[tone].icon)} />
        {label}
      </p>
      <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-white">{value}</p>
      {hint ? <p className="mt-0.5 text-xs text-white/85">{hint}</p> : null}
    </div>
  );
}
