"use client";

import { useState } from "react";
import { format, parseISO } from "date-fns";
import { CalendarClock, Search } from "lucide-react";

import { EmptyState, SectionTitle } from "@/components/manager/kit";
import { paginateItems, TablePagination } from "@/components/manager/TablePagination";
import { WorkspacePanel } from "@/components/manager/workspace";
import { Input } from "@/components/ui/input";
import type { MedicineData } from "@/lib/actions";
import { formatCurrency } from "@/lib/format";
import {
  expiryLabel,
  toNumber,
  type ExpiryTone,
} from "@/lib/inventory";
import { cn } from "@/lib/utils";

export type ExpiryRow = {
  m: MedicineData;
  days: number | null;
  tone: ExpiryTone;
  value: number;
};

const TABS: { value: "all" | ExpiryTone; label: string; tint: string }[] = [
  { value: "all", label: "All stock", tint: "tint-blue" },
  { value: "red", label: "Within 1 month", tint: "tint-rose" },
  { value: "yellow", label: "Within 3 months", tint: "tint-amber" },
  { value: "lime", label: "3–5 months", tint: "tint-lime" },
  { value: "green", label: "5+ months", tint: "tint-emerald" },
];

const PAGE_SIZE = 9;

// Card header colours: saturated, and dark enough for white text.
const TONE_FILL: Partial<Record<ExpiryTone, string>> = {
  red: "#be123c",
  yellow: "#b45309",
  lime: "#4d7c0f",
  green: "#15803d",
};

/** In-date stock grouped by how soon it expires, closest first. */
export function ExpiryWatch({ rows }: { rows: ExpiryRow[] }) {
  const [tab, setTab] = useState<"all" | ExpiryTone>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const term = search.trim().toLowerCase();
  const inTab = (value: "all" | ExpiryTone) => rows.filter((r) => value === "all" || r.tone === value);
  const filtered = inTab(tab).filter(
    ({ m }) => !term || [m.name, m.batch_number, m.supplier_name].some((v) => v?.toLowerCase().includes(term)),
  );
  const paged = paginateItems(filtered, page, PAGE_SIZE);

  return (
    <WorkspacePanel className="space-y-5 p-5 sm:p-6">
      <SectionTitle
        icon={CalendarClock}
        tint="amber"
        title="Expiry watch"
        subtitle="Stock on hand by how soon it expires, closest first"
        right={
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 z-10 size-4 -translate-y-1/2 text-cyan-300" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search medicine, batch or supplier…"
              aria-label="Search expiry watch"
              className="h-10 pl-9"
            />
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5" role="tablist" aria-label="Expiry window">
        {TABS.map((t) => {
          const group = inTab(t.value);
          const active = tab === t.value;
          return (
            <button
              key={t.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setTab(t.value);
                setPage(1);
              }}
              className={cn(
                "rounded-2xl border-2 p-3 text-left transition",
                t.tint,
                active
                  ? "border-white bg-[var(--solid)] shadow-[0_14px_26px_-16px_#000]"
                  : "border-transparent bg-[var(--base-panel)] shadow-[inset_0_-4px_0_var(--solid)] hover:bg-[var(--base-main-2)]",
              )}
            >
              <p className="text-xs font-bold uppercase tracking-wider text-white">{t.label}</p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums text-white">{group.length}</p>
              <p className="truncate text-xs tabular-nums text-white">
                {formatCurrency(group.reduce((s, r) => s + r.value, 0))}
              </p>
            </button>
          );
        })}
      </div>

      {paged.totalCount ? (
        <>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {paged.items.map(({ m, days, tone, value }) => (
              <article
                key={m.id}
                style={{ borderColor: TONE_FILL[tone] ?? "#2563eb" }}
                className="overflow-hidden rounded-2xl border-2 bg-[var(--base-main-2)] shadow-[0_16px_30px_-18px_#000]"
              >
                <header
                  style={{ backgroundColor: TONE_FILL[tone] ?? "#2563eb" }}
                  className="flex items-start justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate font-display text-base font-bold text-white" title={m.name}>{m.name}</p>
                    <p className="truncate text-sm font-semibold text-white">{m.supplier_name || "No supplier"}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-white px-2.5 py-1 text-xs font-extrabold text-slate-900">
                    {expiryLabel(days)}
                  </span>
                </header>
                <dl className="grid grid-cols-2 gap-x-3 gap-y-3 px-4 py-3.5">
                  {[
                    ["Expires", m.expiry_date ? format(parseISO(m.expiry_date), "PP") : "—", "text-white"],
                    ["Batch", m.batch_number || "—", "text-white"],
                    ["In stock", `${toNumber(m.quantity)} units`, "text-cyan-200"],
                    ["Value at cost", formatCurrency(value), "text-emerald-300"],
                  ].map(([label, text, color]) => (
                    <div key={label} className="min-w-0">
                      <dt className="text-[0.68rem] font-extrabold uppercase tracking-[0.12em] text-amber-300">{label}</dt>
                      <dd className={cn("truncate text-base font-bold tabular-nums", color)}>{text}</dd>
                    </div>
                  ))}
                </dl>
              </article>
            ))}
          </div>
          <TablePagination
            page={paged.safePage}
            pageSize={PAGE_SIZE}
            totalCount={paged.totalCount}
            onPageChange={setPage}
            itemLabel="medicines"
          />
        </>
      ) : (
        <EmptyState icon={CalendarClock} tint="emerald" title="Nothing in this range" description="No stocked items match this expiry window or search." />
      )}
    </WorkspacePanel>
  );
}
