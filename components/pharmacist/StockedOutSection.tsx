"use client";

import { useEffect, useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import { Boxes, CalendarDays, PackageOpen, Store, UserRound } from "lucide-react";

import { ExportMenu } from "@/components/manager/ExportMenu";
import { Chip, EmptyState, InitialsAvatar, ListToolbar, SectionTitle, tableHeadClass } from "@/components/manager/kit";
import { paginateItems, TablePagination } from "@/components/manager/TablePagination";
import { WorkspacePanel } from "@/components/manager/workspace";
import { StatTile } from "@/components/pharmacist/kit";
import { Combobox } from "@/components/ui/combobox";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { MedicineData, StockOutData } from "@/lib/actions";
import { unitLabel } from "@/lib/medicineUnits";
import { plural, readyPacks } from "@/lib/packSelling";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 10;

const dayKey = (value: string) => format(parseISO(value), "yyyy-MM-dd");

/** Everything that has left the store for the dispensary, newest first. */
export function StockedOutSection({
  records,
  medicines,
}: {
  records: StockOutData[];
  medicines: MedicineData[];
}) {
  const [search, setSearch] = useState("");
  const [period, setPeriod] = useState("all");
  const [page, setPage] = useState(1);

  const byId = useMemo(() => new Map(medicines.map((m) => [String(m.id), m])), [medicines]);
  const today = format(new Date(), "yyyy-MM-dd");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const since = new Date();
    since.setHours(0, 0, 0, 0);
    since.setDate(since.getDate() - (period === "week" ? 6 : period === "month" ? 29 : 0));
    return records.filter((r) => {
      if (period !== "all" && parseISO(r.created_at) < since) return false;
      if (!q) return true;
      return [r.medicine_name, r.batch_number, r.created_by_name, r.note]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(q));
    });
  }, [records, search, period]);

  const { items: rows, safePage, totalCount } = paginateItems(filtered, page, PAGE_SIZE);
  useEffect(() => {
    if (page !== safePage) setPage(safePage);
  }, [page, safePage]);

  const todays = records.filter((r) => dayKey(r.created_at) === today);
  const readyLines = medicines.filter((m) => readyPacks(m) > 0 || Number(m.loose_stock || 0) > 0).length;
  const unitOf = (r: StockOutData) => plural(unitLabel(r.unit).toLowerCase(), r.quantity);
  const readyNow = (r: StockOutData) => {
    const medicine = r.medicine_id != null ? byId.get(String(r.medicine_id)) : undefined;
    return medicine ? readyPacks(medicine) : null;
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatTile icon={CalendarDays} tone="emerald" label="Stocked out today" value={todays.reduce((s, r) => s + r.quantity, 0)} hint={`${todays.length} movement${todays.length === 1 ? "" : "s"}`} />
        <StatTile icon={Boxes} tone="sky" label="All time" value={records.reduce((s, r) => s + r.quantity, 0).toLocaleString()} hint={`${records.length} movement${records.length === 1 ? "" : "s"}`} />
        <StatTile icon={Store} tone="violet" label="Ready to sell" value={readyLines} hint="stock lines in the dispensary" />
      </div>

      <WorkspacePanel className="space-y-4 p-5 sm:p-6">
        <SectionTitle
          icon={PackageOpen}
          tint="emerald"
          title="Stocked out items"
          subtitle={`Showing ${filtered.length} of ${records.length} movements`}
          right={
            <ExportMenu
              build={() => ({
                fileName: "stocked-out",
                title: "Stocked out items",
                subtitle: `${filtered.length} movements in the current view`,
                summary: [
                  ["Movements", filtered.length],
                  ["Packs moved", filtered.reduce((s, r) => s + r.quantity, 0)],
                ],
                sections: [
                  {
                    name: "Stocked out",
                    heading: "Store to dispensary",
                    columns: [
                      { header: "Date" },
                      { header: "Medicine" },
                      { header: "Batch" },
                      { header: "Quantity", kind: "number" },
                      { header: "Unit" },
                      { header: "By" },
                      { header: "Note" },
                    ],
                    rows: filtered.map((r) => [
                      format(parseISO(r.created_at), "yyyy-MM-dd HH:mm"),
                      r.medicine_name,
                      r.batch_number,
                      r.quantity,
                      unitLabel(r.unit),
                      r.created_by_name,
                      r.note,
                    ]),
                  },
                ],
              })}
            />
          }
        />

        <ListToolbar
          search={search}
          onSearchChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          searchPlaceholder="Search medicine, batch, person or note…"
          extra={
            <div className="w-full sm:w-48">
              <Combobox
                value={period}
                onChange={(v) => {
                  setPeriod(v);
                  setPage(1);
                }}
                options={[
                  { value: "all", label: "All time" },
                  { value: "today", label: "Today" },
                  { value: "week", label: "Last 7 days" },
                  { value: "month", label: "Last 30 days" },
                ]}
              />
            </div>
          }
        />

        {rows.length ? (
          <div className="overflow-x-auto rounded-2xl border border-emerald-300/25">
            <Table>
              <TableHeader>
                <TableRow className="border-white/10 hover:bg-transparent">
                  {["Medicine", "Quantity", "Ready now", "Stocked out by", "When"].map((h) => (
                    <TableHead key={h} className={tableHeadClass}>{h}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => {
                  const left = readyNow(r);
                  return (
                    <TableRow key={r.id} className="border-white/8">
                      <TableCell>
                        <div className="flex min-w-56 items-center gap-3">
                          <InitialsAvatar name={r.medicine_name} />
                          <div className="min-w-0">
                            <p className="whitespace-normal font-bold text-white">{r.medicine_name}</p>
                            <p className="text-xs text-white/55">Batch {r.batch_number || "—"}</p>
                            {r.note ? <p className="whitespace-normal text-xs italic text-white/45">“{r.note}”</p> : null}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Chip className="border-emerald-300/45 bg-emerald-400/15 text-emerald-100">
                          {r.quantity} {unitOf(r)}
                        </Chip>
                      </TableCell>
                      <TableCell>
                        <span className={cn("font-bold tabular-nums", left ? "text-white" : "text-white/40")}>
                          {left === null ? "Removed" : left}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className="inline-flex items-center gap-1.5 text-white/80">
                          <UserRound className="size-3.5 text-cyan-300" />
                          {r.created_by_name || "—"}
                        </span>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <p className="text-sm text-white/85">{format(parseISO(r.created_at), "PP")}</p>
                        <p className="text-xs text-white/45">{format(parseISO(r.created_at), "p")}</p>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        ) : (
          <EmptyState
            icon={PackageOpen}
            tint="emerald"
            title={records.length ? "No movements match" : "Nothing stocked out yet"}
            description={records.length ? "Try another search or period." : "Stock medicines out from Inventory and they are listed here."}
          />
        )}

        {totalCount > 0 ? (
          <TablePagination page={safePage} pageSize={PAGE_SIZE} totalCount={totalCount} onPageChange={setPage} itemLabel="movements" />
        ) : null}
      </WorkspacePanel>
    </div>
  );
}
