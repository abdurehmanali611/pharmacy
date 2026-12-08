"use client";

import { useEffect, useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import { AlertTriangle, Boxes, Package, PackageOpen, TimerReset, Warehouse } from "lucide-react";

import { DosageTag } from "@/components/DosageTag";
import { ExportMenu } from "@/components/manager/ExportMenu";
import { Chip, EmptyState, InitialsAvatar, ListToolbar, SectionTitle, tableHeadClass } from "@/components/manager/kit";
import { paginateItems, TablePagination } from "@/components/manager/TablePagination";
import { WorkspacePanel } from "@/components/manager/workspace";
import { StatTile } from "@/components/pharmacist/kit";
import { StockOutDialog } from "@/components/pharmacist/StockOutDialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Combobox } from "@/components/ui/combobox";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DRUG_CATEGORIES } from "@/constants";
import type { MedicineData } from "@/lib/actions";
import { daysToExpiry, EXPIRY_TONE_CLASSES, expiryLabel, expiryTone } from "@/lib/inventory";
import { isCritical, packName, plural, readyPacks, stockStatus, storePacks } from "@/lib/packSelling";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 10;

const categoryName = (value?: string) => DRUG_CATEGORIES.find((c) => c.value === value)?.name ?? value ?? "—";

const isExpiredLine = (m: MedicineData) => {
  const days = daysToExpiry(m.expiry_date);
  return days !== null && days < 0;
};

/** Something in the store that is still allowed to be dispensed. */
const canStockOut = (m: MedicineData) => storePacks(m) > 0 && !isExpiredLine(m);

/** The store: everything registered, with single and batch stock-out to the dispensary. */
export function InventorySection({
  medicines,
  loading,
  onChanged,
}: {
  medicines: MedicineData[];
  loading: boolean;
  onChanged: () => void | Promise<void>;
}) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [view, setView] = useState("store");
  const [expiry, setExpiry] = useState("all");
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [dialogList, setDialogList] = useState<MedicineData[] | null>(null);

  // Same name together, earliest expiry first, so the batch to move next is on top.
  const sorted = useMemo(
    () =>
      [...medicines].sort(
        (a, b) =>
          a.name.localeCompare(b.name) ||
          (a.expiry_date ?? "9999-12-31").localeCompare(b.expiry_date ?? "9999-12-31"),
      ),
    [medicines],
  );

  // First batch per name (with several batches in the store) that should leave first.
  const moveFirst = useMemo(() => {
    const groups = new Map<string, MedicineData[]>();
    for (const m of sorted) {
      if (!canStockOut(m)) continue;
      const key = m.name.trim().toLowerCase();
      groups.set(key, [...(groups.get(key) ?? []), m]);
    }
    return new Set([...groups.values()].filter((g) => g.length > 1).map((g) => String(g[0].id)));
  }, [sorted]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sorted.filter((m) => {
      if (category !== "all" && m.category !== category) return false;
      if (view === "store" && storePacks(m) === 0) return false;
      if (view === "empty" && storePacks(m) > 0) return false;
      if (view === "critical" && !isCritical(m)) return false;
      if (expiry !== "all") {
        const tone = expiryTone(daysToExpiry(m.expiry_date));
        if (expiry === "expired" ? tone !== "expired" : !(tone === "red" || tone === "yellow")) return false;
      }
      if (!q) return true;
      return [m.name, m.batch_number, m.supplier_name, categoryName(m.category)]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(q));
    });
  }, [sorted, search, category, view, expiry]);

  const { items: rows, safePage, totalCount } = paginateItems(filtered, page, PAGE_SIZE);
  useEffect(() => {
    if (page !== safePage) setPage(safePage);
  }, [page, safePage]);

  const selected = medicines.filter((m) => selectedIds.has(String(m.id)) && canStockOut(m));
  const pageSelectable = rows.filter(canStockOut);
  const allPageSelected = pageSelectable.length > 0 && pageSelectable.every((m) => selectedIds.has(String(m.id)));

  const toggle = (ids: string[], on: boolean) =>
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const id of ids) {
        if (on) next.add(id);
        else next.delete(id);
      }
      return next;
    });

  const stats = useMemo(() => {
    const inStore = medicines.filter((m) => storePacks(m) > 0);
    return {
      lines: inStore.length,
      packs: inStore.reduce((sum, m) => sum + storePacks(m), 0),
      expiring: inStore.filter((m) => {
        const tone = expiryTone(daysToExpiry(m.expiry_date));
        return tone === "red" || tone === "yellow";
      }).length,
      critical: medicines.filter((m) => isCritical(m)).length,
    };
  }, [medicines]);

  const resetPage = (set: (v: string) => void) => (value: string) => {
    set(value);
    setPage(1);
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile icon={Warehouse} tone="violet" label="In store" value={stats.lines} hint="stock lines" />
        <StatTile icon={Boxes} tone="sky" label="Packs in store" value={stats.packs.toLocaleString()} hint="waiting to be stocked out" />
        <StatTile icon={TimerReset} tone="amber" label="Expiring soon" value={stats.expiring} hint="within 3 months" />
        <StatTile icon={AlertTriangle} tone="rose" label="Critical" value={stats.critical} hint="at critical level" />
      </div>

      <WorkspacePanel className="space-y-4 p-5 sm:p-6">
        <SectionTitle
          icon={Warehouse}
          tint="violet"
          title="Store inventory"
          subtitle={`Showing ${filtered.length} of ${medicines.length} stock lines`}
          right={
            <div className="flex flex-wrap items-center gap-2">
              <ExportMenu
                build={() => ({
                  fileName: "store-inventory",
                  title: "Store inventory",
                  subtitle: `${filtered.length} stock lines in the current view`,
                  summary: [
                    ["Stock lines", filtered.length],
                    ["Packs in store", filtered.reduce((sum, m) => sum + storePacks(m), 0)],
                    ["Packs ready to sell", filtered.reduce((sum, m) => sum + readyPacks(m), 0)],
                  ],
                  sections: [
                    {
                      name: "Inventory",
                      heading: "Store inventory",
                      columns: [
                        { header: "Medicine" },
                        { header: "Category" },
                        { header: "Batch" },
                        { header: "Unit" },
                        { header: "In store", kind: "number" },
                        { header: "Ready", kind: "number" },
                        { header: "Expiry" },
                      ],
                      rows: filtered.map((m) => [
                        m.name,
                        categoryName(m.category),
                        m.batch_number ?? "",
                        packName(m),
                        storePacks(m),
                        readyPacks(m),
                        m.expiry_date ?? "",
                      ]),
                    },
                  ],
                })}
              />
              <Button
                type="button"
                className="gap-1.5 bg-none bg-emerald-500 text-[#06231a] hover:bg-emerald-400"
                disabled={loading || !selected.length}
                onClick={() => setDialogList(selected)}
              >
                <PackageOpen className="size-4" />
                {selected.length ? `Stock out selected (${selected.length})` : "Select items to stock out"}
              </Button>
            </div>
          }
        />

        <ListToolbar
          search={search}
          onSearchChange={resetPage(setSearch)}
          searchPlaceholder="Search medicine, batch, supplier or category…"
          filterValue={category}
          onFilterChange={resetPage(setCategory)}
          filterOptions={[{ value: "all", label: "All categories" }, ...DRUG_CATEGORIES.map((c) => ({ value: c.value, label: c.name }))]}
          filterPlaceholder="Category…"
          extra={
            <>
              <div className="w-full sm:w-44">
                <Combobox
                  value={view}
                  onChange={resetPage(setView)}
                  options={[
                    { value: "store", label: "Has store stock" },
                    { value: "all", label: "All lines" },
                    { value: "empty", label: "Store empty" },
                    { value: "critical", label: "Critical" },
                  ]}
                />
              </div>
              <div className="w-full sm:w-44">
                <Combobox
                  value={expiry}
                  onChange={resetPage(setExpiry)}
                  options={[
                    { value: "all", label: "Any expiry" },
                    { value: "expiring", label: "Expiring soon" },
                    { value: "expired", label: "Expired" },
                  ]}
                />
              </div>
            </>
          }
        />

        {rows.length ? (
          <div className="overflow-x-auto rounded-2xl border border-violet-300/25">
            <Table>
              <TableHeader>
                <TableRow className="border-white/10 hover:bg-transparent">
                  <TableHead className="w-10">
                    <Checkbox
                      checked={allPageSelected}
                      disabled={!pageSelectable.length}
                      onCheckedChange={(v) => toggle(pageSelectable.map((m) => String(m.id)), v === true)}
                      aria-label="Select all on this page"
                    />
                  </TableHead>
                  {["Medicine", "Batch & expiry", "In store", "Ready to sell", ""].map((h, i) => (
                    <TableHead key={`${h}-${i}`} className={tableHeadClass}>{h}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((m) => {
                  const id = String(m.id);
                  const days = daysToExpiry(m.expiry_date);
                  const store = storePacks(m);
                  const ready = readyPacks(m);
                  const movable = canStockOut(m);
                  const status = stockStatus(m);
                  const checked = selectedIds.has(id) && movable;
                  return (
                    <TableRow key={id} className={cn("border-white/8", checked && "bg-emerald-400/8")}>
                      <TableCell>
                        <Checkbox
                          checked={checked}
                          disabled={!movable}
                          onCheckedChange={(v) => toggle([id], v === true)}
                          aria-label={`Select ${m.name}`}
                        />
                      </TableCell>
                      <TableCell>
                        <div className="flex min-w-56 items-center gap-3">
                          <InitialsAvatar name={m.name} />
                          <div className="min-w-0">
                            <p className="flex flex-wrap items-center gap-1.5 whitespace-normal font-bold text-white">
                              {m.name}
                              <DosageTag value={m.dosage} />
                            </p>
                            <p className="text-xs text-white/55">{categoryName(m.category)}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <p className="text-sm text-white/85">{m.batch_number || "—"}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          {m.expiry_date ? (
                            <Chip className={EXPIRY_TONE_CLASSES[expiryTone(days)]} title={format(parseISO(m.expiry_date), "PP")}>
                              {expiryLabel(days)}
                            </Chip>
                          ) : (
                            <span className="text-xs text-white/45">No expiry</span>
                          )}
                          {moveFirst.has(id) ? (
                            <Chip className="border-amber-300/45 bg-amber-400/18 text-amber-100">Move first</Chip>
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell>
                        <p className={cn("text-base font-bold tabular-nums", store > 0 ? "text-white" : "text-white/35")}>{store}</p>
                        <p className="text-xs text-white/45">{plural(packName(m), store)}</p>
                        {status !== "ok" ? (
                          <Chip className="mt-1 border-rose-300/45 bg-rose-400/18 text-rose-100">
                            {status === "out" ? "Out of stock" : "Critical"}
                          </Chip>
                        ) : null}
                      </TableCell>
                      <TableCell>
                        <p className={cn("text-base font-bold tabular-nums", ready > 0 ? "text-emerald-200" : "text-white/35")}>{ready}</p>
                        {Number(m.loose_stock || 0) > 0 ? (
                          <p className="text-xs text-white/45">+ {m.loose_stock} loose</p>
                        ) : null}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="gap-1.5 border-emerald-300/35 bg-emerald-400/10 text-emerald-100 hover:bg-emerald-400/20 hover:text-white"
                          disabled={loading || !movable}
                          onClick={() => setDialogList([m])}
                        >
                          <PackageOpen className="size-3.5" />
                          {isExpiredLine(m) ? "Expired" : "Stock out"}
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        ) : (
          <EmptyState
            icon={Package}
            tint="violet"
            title={medicines.length ? "No lines match" : "No medicines registered yet"}
            description={medicines.length ? "Try another search or filter." : "The manager registers medicines; they arrive here."}
          />
        )}

        {totalCount > 0 ? (
          <TablePagination page={safePage} pageSize={PAGE_SIZE} totalCount={totalCount} onPageChange={setPage} itemLabel="lines" />
        ) : null}
      </WorkspacePanel>

      <StockOutDialog
        medicines={dialogList}
        onClose={() => setDialogList(null)}
        onSuccess={async () => {
          setSelectedIds(new Set());
          await onChanged();
        }}
      />
    </div>
  );
}
