"use client";

import { useState } from "react";
import { Flame, HandCoins, Search } from "lucide-react";

import { Chip, EmptyState, InitialsAvatar, SectionTitle, tableHeadClass } from "@/components/manager/kit";
import { categoryName, MedicineCell, MedicineSheet } from "@/components/manager/report/CreditMedicine";
import { paginateItems, TablePagination } from "@/components/manager/TablePagination";
import { WorkspacePanel } from "@/components/manager/workspace";
import { Combobox } from "@/components/ui/combobox";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { MedicineData } from "@/lib/actions";
import { formatCurrency } from "@/lib/format";
import { creditDue, paidAmount, totalCost } from "@/lib/inventory";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 10;

// Supplier and Paid drop out on narrow screens; the medicine detail still shows them.
const COLUMNS = [
  ["Priority", "w-28"],
  ["Medicine", ""],
  ["Supplier", "hidden w-[22%] sm:table-cell"],
  ["Paid", "hidden w-[20%] md:table-cell"],
  ["Due", "w-28 lg:w-36"],
] as const;

/**
 * Money owed to suppliers: totals per supplier on top, then every stock line on
 * credit. `lines` must already be sorted oldest first, which sets the priority.
 */
export function CreditLedger({ lines }: { lines: MedicineData[] }) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [page, setPage] = useState(1);
  const [now] = useState(() => Date.now());
  const [detail, setDetail] = useState<{ m: MedicineData; priority: number; age: number } | null>(null);

  const total = lines.reduce((s, m) => s + creditDue(m), 0);

  const suppliers = new Map<string, { due: number; count: number }>();
  for (const m of lines) {
    const name = m.supplier_name || "Unknown";
    const row = suppliers.get(name) ?? { due: 0, count: 0 };
    suppliers.set(name, { due: row.due + creditDue(m), count: row.count + 1 });
  }
  const bySupplier = [...suppliers.entries()].sort((a, b) => b[1].due - a[1].due);

  const categoryOptions = [
    { value: "all", label: "All categories" },
    ...[...new Set(lines.map((m) => categoryName(m.category)))].sort().map((name) => ({ value: name, label: name })),
  ];
  // A category can disappear once its last line is paid off.
  const activeCategory = categoryOptions.some((o) => o.value === category) ? category : "all";

  const term = search.trim().toLowerCase();
  const filtered = lines
    .map((m, index) => ({ m, priority: index + 1 }))
    .filter(
      ({ m }) =>
        (activeCategory === "all" || categoryName(m.category) === activeCategory) &&
        (!term || [m.name, m.batch_number, m.supplier_name].some((v) => v?.toLowerCase().includes(term))),
    );
  const paged = paginateItems(filtered, page, PAGE_SIZE);

  return (
    <WorkspacePanel className="space-y-5 p-5 sm:p-6">
      <SectionTitle
        icon={HandCoins}
        tint="cyan"
        title="Credit ledger — pay the oldest first"
        subtitle={`${lines.length} line${lines.length === 1 ? "" : "s"} on credit · ${formatCurrency(total)} outstanding`}
      />

      {lines.length ? (
        <>
          <section className="min-w-0 space-y-2.5">
            <p className="text-[0.65rem] font-bold uppercase tracking-[0.16em] text-cyan-200">Owed per supplier</p>
            <div className="flex snap-x gap-3 overflow-x-auto pb-3">
              {bySupplier.map(([name, { due, count }]) => {
                const share = total ? Math.round((due / total) * 100) : 0;
                return (
                  <div key={name} className="w-60 shrink-0 snap-start rounded-2xl border border-[var(--base-main-2)] bg-[var(--base-panel)] p-3.5">
                    <div className="flex items-center gap-2.5">
                      <InitialsAvatar name={name} className="size-9 rounded-xl text-xs" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-white" title={name}>{name}</p>
                        <p className="text-xs text-white/60">{count} line{count === 1 ? "" : "s"}</p>
                      </div>
                    </div>
                    <p className="mt-2.5 font-display text-lg font-bold tabular-nums text-cyan-200">{formatCurrency(due)}</p>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                      <div className="h-full rounded-full bg-cyan-400" style={{ width: `${share}%` }} />
                    </div>
                    <p className="mt-1 text-xs tabular-nums text-white/60">{share}% of what is owed</p>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative w-full sm:max-w-sm">
                <Search className="pointer-events-none absolute left-3 top-1/2 z-10 size-4 -translate-y-1/2 text-cyan-300" />
                <Input
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search medicine, batch or supplier…"
                  aria-label="Search credit ledger"
                  className="h-10 pl-9"
                />
              </div>
              <div className="w-full sm:w-64">
                <Combobox
                  value={activeCategory}
                  onChange={(value) => {
                    setCategory(value || "all");
                    setPage(1);
                  }}
                  options={categoryOptions}
                  placeholder="All categories"
                  searchPlaceholder="Search categories…"
                  emptyText="Nothing found."
                />
              </div>
            </div>

            <div className="overflow-auto rounded-2xl border border-violet-300/25">
              <Table className="table-fixed">
                <TableHeader>
                  <TableRow className="border-white/10 hover:bg-transparent">
                    {COLUMNS.map(([label, width]) => (
                      <TableHead key={label} className={cn(tableHeadClass, "px-2.5 tracking-wider", width)}>{label}</TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paged.items.map(({ m, priority }) => {
                    const cost = totalCost(m);
                    const paid = paidAmount(m);
                    const age = m.created_at ? Math.max(0, Math.round((now - new Date(m.created_at).getTime()) / 86_400_000)) : 0;
                    return (
                      <TableRow key={m.id} className="border-white/8">
                        <TableCell className="px-2.5 py-2.5">
                          {priority === 1 ? (
                            <Chip className="border-rose-300 bg-rose-600 text-white">
                              <Flame className="hidden size-3 sm:block" />
                              Pay first
                            </Chip>
                          ) : (
                            <Chip className="border-white/25 bg-white/8 text-white">#{priority}</Chip>
                          )}
                        </TableCell>
                        <TableCell className="px-2.5 py-2.5">
                          <MedicineCell m={m} onOpen={() => setDetail({ m, priority, age })} />
                        </TableCell>
                        <TableCell className="hidden px-2.5 py-2.5 sm:table-cell">
                          <p className="truncate font-semibold text-cyan-200" title={m.supplier_name}>{m.supplier_name || "—"}</p>
                          <p className="text-xs font-semibold text-amber-300">{age}d old</p>
                        </TableCell>
                        <TableCell className="hidden px-2.5 py-2.5 md:table-cell">
                          <p className="truncate text-xs font-bold text-emerald-300">{formatCurrency(paid)}</p>
                          <p className="truncate text-xs text-sky-200">of {formatCurrency(cost)}</p>
                          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
                            <div
                              className="h-full rounded-full bg-emerald-400"
                              style={{ width: `${cost ? Math.min(100, (paid / cost) * 100) : 0}%` }}
                            />
                          </div>
                        </TableCell>
                        <TableCell className="whitespace-normal break-words px-2.5 py-2.5 font-bold tabular-nums !text-rose-300">
                          {formatCurrency(creditDue(m))}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {!paged.totalCount ? (
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={COLUMNS.length} className="whitespace-normal py-10 text-center text-sm text-white/70">
                        No credit lines match this search or category.
                      </TableCell>
                    </TableRow>
                  ) : null}
                </TableBody>
              </Table>
            </div>

            <TablePagination
              page={paged.safePage}
              pageSize={PAGE_SIZE}
              totalCount={paged.totalCount}
              onPageChange={setPage}
              itemLabel="credit lines"
            />
          </section>
        </>
      ) : (
        <EmptyState icon={HandCoins} tint="emerald" title="No credit outstanding" description="Every stock line is fully paid." />
      )}
      <MedicineSheet line={detail} onClose={() => setDetail(null)} />
    </WorkspacePanel>
  );
}
