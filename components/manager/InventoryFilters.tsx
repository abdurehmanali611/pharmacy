"use client";

import { RotateCcw, Search, SlidersHorizontal, X, type LucideIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type FilterField = {
  label: string;
  icon: LucideIcon;
  /** Colour of the label and its icon chip. */
  tone: { text: string; chip: string };
  value: string;
  onChange: (value: string) => void;
  /** The first option must be the "all" one, with value "all". */
  options: ComboboxOption[];
  searchPlaceholder: string;
};

/** Coloured dot shown beside a filter option. */
export const filterDot = (color: string) => <span className={cn("size-2.5 shrink-0 rounded-full", color)} />;

/** Search box and labelled filters, with the active ones highlighted. */
export function InventoryFilters({
  search,
  onSearchChange,
  searchPlaceholder,
  fields,
  shown,
  total,
  onReset,
}: {
  search: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder: string;
  fields: FilterField[];
  shown: number;
  total: number;
  onReset: () => void;
}) {
  const active = fields.filter((f) => f.value !== "all").length + (search.trim() ? 1 : 0);

  return (
    <div className="space-y-4 rounded-2xl border border-[var(--base-border)] bg-[var(--base-main)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2.5 text-sm font-bold text-white">
          <span className="flex size-8 items-center justify-center rounded-xl bg-violet-600 text-white">
            <SlidersHorizontal className="size-4" />
          </span>
          Search and filter
          {active ? (
            <span className="rounded-full bg-emerald-400 px-2 py-0.5 text-xs font-extrabold text-[#06231a]">{active} active</span>
          ) : null}
        </p>
        <div className="flex items-center gap-2">
          <p className="rounded-full bg-[var(--base-deep)] px-3 py-1 text-xs font-bold text-sky-200" aria-live="polite">
            <span className="text-sm tabular-nums text-cyan-300">{shown}</span> of <span className="tabular-nums text-white">{total}</span> lines
          </p>
          {active ? (
            <Button type="button" size="sm" variant="ghost" className="gap-1.5 font-bold text-rose-300 hover:text-rose-200" onClick={onReset}>
              <RotateCcw className="size-3.5" />
              Clear all
            </Button>
          ) : null}
        </div>
      </div>

      <div className="relative">
        <span className="pointer-events-none absolute left-2 top-1/2 z-10 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg bg-cyan-400 text-[#06231a]">
          <Search className="size-4" />
        </span>
        <Input
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={searchPlaceholder}
          aria-label="Search stock lines"
          className={cn(
            "h-12 pl-12 pr-11 text-[0.95rem] font-semibold",
            search && "!border-emerald-400",
          )}
        />
        {search ? (
          <button
            type="button"
            onClick={() => onSearchChange("")}
            aria-label="Clear search"
            className="absolute right-2.5 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-lg text-sky-200 transition hover:bg-white/10 hover:text-white"
          >
            <X className="size-4" />
          </button>
        ) : null}
      </div>

      <div className={cn("grid gap-3 sm:grid-cols-2", fields.length > 3 ? "xl:grid-cols-4" : "lg:grid-cols-3")}>
        {fields.map((field) => (
          <div key={field.label} className="min-w-0 space-y-1.5">
            <p className={cn("flex items-center gap-1.5 text-[0.68rem] font-extrabold uppercase tracking-[0.12em]", field.tone.text)}>
              <span className={cn("flex size-5 items-center justify-center rounded-md text-[#0f1640]", field.tone.chip)}>
                <field.icon className="size-3" />
              </span>
              {field.label}
            </p>
            <Combobox
              value={field.value}
              onChange={field.onChange}
              options={field.options}
              searchPlaceholder={field.searchPlaceholder}
              emptyText="Nothing found."
              contentClassName="min-w-56"
              className={cn(
                "h-11 font-bold",
                field.value !== "all" && "!border-emerald-400 !bg-[#14485a]",
              )}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
