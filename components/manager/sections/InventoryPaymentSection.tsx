"use client";

import { useEffect, useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import {
  BadgeCheck,
  Banknote,
  CalendarClock,
  HandCoins,
  Layers,
  PackageCheck,
  PackageX,
  ShoppingCart,
  Truck,
  Wallet,
} from "lucide-react";

import { Chip, EmptyState, InitialsAvatar, SectionTitle, tableHeadClass } from "@/components/manager/kit";
import { ExportMenu } from "@/components/manager/ExportMenu";
import { filterDot, InventoryFilters } from "@/components/manager/InventoryFilters";
import { categoryName, DetailBlock } from "@/components/manager/report/CreditMedicine";
import { RecordHover, RecordSheet } from "@/components/manager/report/RecordDetail";
import { paginateItems, TablePagination } from "@/components/manager/TablePagination";
import { WorkspacePanel } from "@/components/manager/workspace";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { MedicineData, PurchaseData, StockLossData, SupplierData } from "@/lib/actions";
import { formatCurrency } from "@/lib/format";
import {
  buildMovement,
  creditDue,
  daysToExpiry,
  EXPIRY_TONE_CLASSES,
  expiryLabel,
  expiryTone,
  paidAmount,
  paymentBucket,
  toNumber,
  totalCost,
  type MovementRow,
} from "@/lib/inventory";
import { cn } from "@/lib/utils";
import { isCritical, trimNumber } from "@/lib/packSelling";

export type InventoryMode = "all" | "credit" | "paid";

const PAGE_SIZE = 10;

// The supplier drops out on narrower screens; the detail sheet keeps it.
const INVENTORY_COLUMNS = [
  ["Medicine", "w-[38%] max-lg:w-[42%]"],
  ["Supplier", "hidden lg:table-cell w-[18%]"],
  ["Quantity", ""],
  ["Payment", "text-right"],
] as const;

const MODE_COPY: Record<InventoryMode, { title: string; subtitle: string; tint: "violet" | "pink" | "emerald"; icon: typeof Wallet }> = {
  all: {
    title: "All inventory lines",
    subtitle: "Every stock line with what was bought, sold and what is still on the shelf",
    tint: "violet",
    icon: Layers,
  },
  credit: {
    title: "Credit items",
    subtitle: "Lines bought on credit, oldest first, so you know what to pay next",
    tint: "pink",
    icon: HandCoins,
  },
  paid: {
    title: "Fully paid items",
    subtitle: "Lines that have been paid for in full",
    tint: "emerald",
    icon: BadgeCheck,
  },
};

type Row = MovementRow & {
  total: number;
  paid: number;
  due: number;
  bucket: "paid" | "credit";
  days: number | null;
};

const STOCK_OPTIONS = [
  ["all", "All stock", "bg-violet-400"],
  ["in_stock", "In stock", "bg-emerald-400"],
  ["sold_out", "Sold out", "bg-rose-400"],
  ["sold", "Has sales", "bg-cyan-400"],
  ["unsold", "Never sold", "bg-amber-400"],
] as const;

const EXPIRY_OPTIONS = [
  ["all", "Any expiry", "bg-violet-400"],
  ["expired", "Expired", "bg-rose-500"],
  ["expiring", "Expiring (≤ 3 mo)", "bg-amber-400"],
  ["lime", "3–5 months", "bg-lime-400"],
  ["green", "5+ months", "bg-emerald-400"],
] as const;

const PAYMENT_OPTIONS = [
  ["all", "Any payment", "bg-violet-400"],
  ["credit", "On credit", "bg-rose-400"],
  ["paid", "Fully paid", "bg-emerald-400"],
] as const;

function matchesStock(r: Row, filter: string) {
  if (filter === "in_stock") return r.inStock > 0;
  if (filter === "sold_out") return r.inStock <= 0;
  if (filter === "sold") return r.sold > 0;
  if (filter === "unsold") return r.sold <= 0;
  return true;
}

function matchesExpiry(r: Row, filter: string) {
  if (filter === "all") return true;
  const tone = expiryTone(r.days);
  return filter === "expiring" ? tone === "red" || tone === "yellow" : tone === filter;
}

/** Sold / lost / in-stock split of everything that was received. */
function QuantityBar({ row, className }: { row: Pick<Row, "received" | "sold" | "lost" | "inStock">; className?: string }) {
  const base = Math.max(row.received, row.sold + row.lost + row.inStock, 1);
  const pct = (n: number) => `${Math.min(100, (n / base) * 100)}%`;
  return (
    <div className={cn("flex h-2 overflow-hidden rounded-full bg-white/10", className)} title={`${row.sold} sold · ${row.lost} lost · ${row.inStock} in stock`}>
      <div className="h-full bg-[linear-gradient(90deg,#10b981,#38bdf8)]" style={{ width: pct(row.sold) }} />
      <div className="h-full bg-amber-400" style={{ width: pct(row.lost) }} />
      <div className="h-full bg-[linear-gradient(90deg,#34d399,#22d3ee)]" style={{ width: pct(row.inStock) }} />
    </div>
  );
}

/** Everything about one stock line, shown in the side sheet. */
function lineSheet(row: Row, purchases: PurchaseData[], losses: StockLossData[], supplier?: SupplierData) {
  const m = row.medicine;
  const myPurchases = purchases.filter((p) => String(p.medicine_id) === String(m.id));
  const myLosses = losses.filter((l) => String(l.medicine_id) === String(m.id));
  const revenue = myPurchases.reduce((s, p) => s + toNumber(p.total_price), 0);
  const profit = myPurchases.reduce((s, p) => s + toNumber(p.profit), 0);
  const owed = row.bucket === "credit";
  const share = row.total ? Math.min(100, Math.round((row.paid / row.total) * 100)) : 0;
  const chip = "rounded-full bg-[var(--base-deep)] px-2.5 py-1 text-xs font-bold";

  return {
    lead: <InitialsAvatar name={m.name} className="size-14 text-lg" />,
    title: m.name,
    subtitle: m.supplier_name || "No supplier",
    chips: (
      <>
        <span className={cn(chip, owed ? "text-rose-300" : "text-emerald-300")}>{owed ? "On credit" : "Fully paid"}</span>
        <span className={cn(chip, "text-emerald-300")}>{categoryName(m.category)}</span>
        <span className={cn(chip, "text-sky-200")}>Batch {m.batch_number || "—"}</span>
        {m.expiry_date ? <Chip className={EXPIRY_TONE_CLASSES[expiryTone(row.days)]}>{expiryLabel(row.days)}</Chip> : null}
      </>
    ),
    body: (
      <>
        <section className={cn("space-y-3 rounded-2xl border bg-[var(--base-main)] p-4", owed ? "border-rose-400/60" : "border-emerald-400/60")}>
          <div>
            <p className="text-[0.65rem] font-extrabold uppercase tracking-[0.14em] text-amber-300">{owed ? "Still owed" : "Paid in full"}</p>
            <p className={cn("font-display text-3xl font-extrabold tabular-nums", owed ? "text-rose-300" : "text-emerald-300")}>
              {formatCurrency(owed ? row.due : row.total)}
            </p>
            <p className="text-xs font-semibold text-sky-200">
              Paid {formatCurrency(row.paid)} of {formatCurrency(row.total)} · {share}%
            </p>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-[var(--base-deep)]">
            <div className="h-full rounded-full bg-emerald-400" style={{ width: `${share}%` }} />
          </div>
        </section>

        <DetailBlock
          title="Quantity movement"
          icon={PackageCheck}
          tone="bg-violet-600"
          rows={[
            ["Received", trimNumber(row.received)],
            ["Sold", trimNumber(row.sold), "text-cyan-300"],
            ["Damaged / wasted", trimNumber(row.lost), "text-amber-300"],
            ["In stock", trimNumber(row.inStock), row.inStock <= 0 ? "text-rose-300" : "text-emerald-300"],
          ]}
        >
          <div className="border-t border-[var(--base-divider)] p-4">
            <QuantityBar row={row} className="h-3" />
          </div>
        </DetailBlock>

        <DetailBlock
          title="Pricing"
          icon={Banknote}
          tone="bg-emerald-600"
          rows={[
            ["Sale price", formatCurrency(toNumber(m.price)), "text-emerald-300"],
            ["Cost price", formatCurrency(toNumber(m.cost)), "text-sky-200"],
            ["Margin per unit", formatCurrency(toNumber(m.price) - toNumber(m.cost)), "text-lime-300"],
            ["Revenue so far", formatCurrency(revenue), "text-emerald-300"],
            ["Profit so far", formatCurrency(profit), "text-lime-300"],
          ]}
        />

        <DetailBlock
          title="Supplier and dates"
          icon={Truck}
          tone="bg-cyan-600"
          rows={[
            ["Supplier", m.supplier_name || "—"],
            ["Phone", supplier?.supplier_phone || m.supplier_phone || "—"],
            ["Email", supplier?.supplier_email || m.supplier_email || "—"],
            ["Added on", m.created_at ? format(parseISO(m.created_at), "PP") : "—"],
            ["Expiry date", m.expiry_date ? format(parseISO(m.expiry_date), "PP") : "—", "text-amber-300"],
          ]}
        />

        <DetailBlock title={`Sales history (${myPurchases.length})`} icon={ShoppingCart} tone="bg-sky-600">
          {myPurchases.length ? (
            <ul className="max-h-56 divide-y divide-[var(--base-divider)] overflow-y-auto px-4">
              {myPurchases.slice(0, 20).map((p) => (
                <li key={p.id} className="flex items-start justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-white">{format(new Date(p.created_at), "PP p")}</p>
                    <p className="text-xs tabular-nums text-cyan-300">
                      {p.quantity}
                      {p.sale_unit === "loose" && p.unit_name ? ` ${p.unit_name}` : ""} × {formatCurrency(toNumber(p.price))}
                    </p>
                  </div>
                  <p className="shrink-0 text-sm font-bold tabular-nums text-emerald-300">{formatCurrency(toNumber(p.total_price))}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="p-4 text-sm text-sky-200">Nothing sold from this line yet.</p>
          )}
        </DetailBlock>

        <DetailBlock title={`Damaged / recalled (${myLosses.length})`} icon={PackageX} tone="bg-amber-600">
          {myLosses.length ? (
            <ul className="divide-y divide-[var(--base-divider)] px-4">
              {myLosses.map((l) => (
                <li key={l.id} className="flex items-start justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-white">
                      {l.kind === "recall" ? "Recall" : "Damaged"} · {format(new Date(l.created_at), "PP")}
                    </p>
                    <p className="break-words text-xs text-sky-200">{l.note || "No note"}</p>
                  </div>
                  <p className="shrink-0 text-right text-sm font-bold tabular-nums text-amber-300">
                    {l.quantity} units · {formatCurrency(toNumber(l.value))}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="p-4 text-sm text-sky-200">No write-offs for this line.</p>
          )}
        </DetailBlock>
      </>
    ),
  };
}

export function InventoryPaymentSection({
  mode,
  medicines,
  purchases,
  stockLosses,
  suppliers,
}: {
  mode: InventoryMode;
  medicines: MedicineData[];
  purchases: PurchaseData[];
  stockLosses: StockLossData[];
  suppliers: SupplierData[];
}) {
  const copy = MODE_COPY[mode];
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [supplierFilter, setSupplierFilter] = useState("all");
  const [stockFilter, setStockFilter] = useState("all");
  const [expiryFilter, setExpiryFilter] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [detail, setDetail] = useState<Row | null>(null);

  const rows = useMemo<Row[]>(
    () =>
      buildMovement(medicines, purchases, stockLosses).map((r) => ({
        ...r,
        total: totalCost(r.medicine),
        paid: paidAmount(r.medicine),
        due: creditDue(r.medicine),
        bucket: paymentBucket(r.medicine),
        days: daysToExpiry(r.medicine.expiry_date),
      })),
    [medicines, purchases, stockLosses],
  );

  // The submenu decides the base set; the toolbar filters narrow it further.
  const baseRows = useMemo(() => {
    const scoped =
      mode === "credit" ? rows.filter((r) => r.bucket === "credit") : mode === "paid" ? rows.filter((r) => r.bucket === "paid") : rows;
    // Credit items: oldest first, because that is the one to pay first.
    return mode === "credit"
      ? [...scoped].sort((a, b) => new Date(a.medicine.created_at ?? 0).getTime() - new Date(b.medicine.created_at ?? 0).getTime())
      : scoped;
  }, [mode, rows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return baseRows.filter((r) => {
      const m = r.medicine;
      if (supplierFilter !== "all" && m.supplier_name !== supplierFilter) return false;
      if (!matchesStock(r, stockFilter)) return false;
      if (mode === "all" && paymentFilter !== "all" && r.bucket !== paymentFilter) return false;
      if (!matchesExpiry(r, expiryFilter)) return false;
      if (!q) return true;
      return [m.name, m.batch_number, m.supplier_name, m.category].filter(Boolean).some((f) => String(f).toLowerCase().includes(q));
    });
  }, [baseRows, expiryFilter, mode, paymentFilter, search, stockFilter, supplierFilter]);

  const { items: pageRows, safePage, totalCount } = paginateItems(filtered, page, PAGE_SIZE);
  useEffect(() => {
    if (page !== safePage) setPage(safePage);
  }, [page, safePage]);

  const totals = useMemo(() => {
    const sum = (pick: (r: Row) => number) => filtered.reduce((s, r) => s + pick(r), 0);
    return {
      received: sum((r) => r.received),
      sold: sum((r) => r.sold),
      lost: sum((r) => r.lost),
      inStock: sum((r) => r.inStock),
      total: sum((r) => r.total),
      paid: sum((r) => r.paid),
      due: sum((r) => r.due),
    };
  }, [filtered]);

  const supplierOptions = useMemo(
    () => [
      { value: "all", label: "All suppliers", icon: filterDot("bg-violet-400"), count: baseRows.length },
      ...[...new Set(medicines.map((m) => m.supplier_name).filter(Boolean))].sort().map((name) => ({
        value: name,
        label: name,
        icon: filterDot("bg-cyan-400"),
        count: baseRows.filter((r) => r.medicine.supplier_name === name).length,
      })),
    ],
    [baseRows, medicines],
  );
  // Each option shows how many lines of this view fall under it.
  const toOptions = (list: readonly (readonly [string, string, string])[], matches: (r: Row, value: string) => boolean) =>
    list.map(([value, label, dot]) => ({
      value,
      label,
      icon: filterDot(dot),
      count: baseRows.filter((r) => matches(r, value)).length,
    }));
  const reset = <T,>(set: (v: T) => void) => (value: T) => {
    set(value);
    setPage(1);
  };

  const sellThrough = totals.received ? Math.round((totals.sold / totals.received) * 100) : 0;

  return (
    <div className="space-y-5">

      <WorkspacePanel className="space-y-4 p-5 sm:p-6">
        <SectionTitle
          icon={PackageCheck}
          tint="sky"
          title="Overall quantity"
          subtitle={`${sellThrough}% of everything received has been sold`}
        />
        <QuantityBar row={totals} className="h-3.5" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            ["Received", totals.received, "text-white", "border-white/20"],
            ["Sold", totals.sold, "text-fuchsia-200", "border-fuchsia-300/40"],
            ["Damaged / wasted", totals.lost, "text-amber-200", "border-amber-300/40"],
            ["Unsold · in stock", totals.inStock, "text-emerald-200", "border-emerald-300/40"],
          ].map(([label, value, cls, border]) => (
            <div key={label as string} className={cn("rounded-2xl border bg-white/4 px-4 py-3", border as string)}>
              <p className="text-[0.65rem] font-bold uppercase tracking-[0.14em] text-white/60">{label}</p>
              <p className={cn("mt-1 font-display text-2xl font-bold tabular-nums", cls as string)}>{trimNumber(value as number)}</p>
            </div>
          ))}
        </div>
      </WorkspacePanel>

      <WorkspacePanel className="space-y-5 p-5 sm:p-6">
        <SectionTitle
          icon={copy.icon}
          tint={copy.tint}
          title={copy.title}
          subtitle={`Showing ${filtered.length} of ${baseRows.length} · ${copy.subtitle}`}
          right={
            <ExportMenu
              build={() => {
                const owed = filtered.reduce((sum, r) => sum + r.due, 0);
                const total = filtered.reduce((sum, r) => sum + r.total, 0);
                const paid = filtered.reduce((sum, r) => sum + r.paid, 0);
                return {
                  fileName: `inventory-payment-${mode}`,
                  title: copy.title,
                  subtitle: `${filtered.length} stock line${filtered.length === 1 ? "" : "s"} in the current view`,
                  summary: [
                    ["Stock lines", filtered.length],
                    ["Total cost", total],
                    ["Paid", paid],
                    ["Credit owed", owed],
                  ],
                  sections: [
                    {
                      name: copy.title,
                      heading: copy.title,
                      columns: [
                        { header: "Medicine" },
                        { header: "Supplier" },
                        { header: "Batch" },
                        { header: "Received", kind: "number" },
                        { header: "Sold", kind: "number" },
                        { header: "Lost", kind: "number" },
                        { header: "In stock", kind: "number" },
                        { header: "Total cost", kind: "money" },
                        { header: "Paid", kind: "money" },
                        { header: "Owed", kind: "money" },
                        { header: "Status" },
                      ],
                      rows: filtered.map((r) => [
                        r.medicine.name,
                        r.medicine.supplier_name ?? "",
                        r.medicine.batch_number ?? "",
                        r.received,
                        r.sold,
                        r.lost,
                        r.inStock,
                        r.total,
                        r.paid,
                        r.due,
                        r.bucket === "credit" ? "Credit" : "Fully paid",
                      ]),
                      totals: ["Total", "", "", "", "", "", "", total, paid, owed, ""],
                    },
                  ],
                };
              }}
            />
          }
        />
        <InventoryFilters
          search={search}
          onSearchChange={reset(setSearch)}
          searchPlaceholder="Search medicine, batch, supplier or category…"
          shown={filtered.length}
          total={baseRows.length}
          onReset={() => {
            setSearch("");
            setSupplierFilter("all");
            setStockFilter("all");
            setExpiryFilter("all");
            setPaymentFilter("all");
            setPage(1);
          }}
          fields={[
            {
              label: "Supplier",
              icon: Truck,
              tone: { text: "text-cyan-300", chip: "bg-cyan-300" },
              value: supplierFilter,
              onChange: reset(setSupplierFilter),
              options: supplierOptions,
              searchPlaceholder: "Search suppliers…",
            },
            {
              label: "Stock",
              icon: PackageCheck,
              tone: { text: "text-emerald-300", chip: "bg-emerald-300" },
              value: stockFilter,
              onChange: reset(setStockFilter),
              options: toOptions(STOCK_OPTIONS, matchesStock),
              searchPlaceholder: "Search stock states…",
            },
            {
              label: "Expiry",
              icon: CalendarClock,
              tone: { text: "text-amber-300", chip: "bg-amber-300" },
              value: expiryFilter,
              onChange: reset(setExpiryFilter),
              options: toOptions(EXPIRY_OPTIONS, matchesExpiry),
              searchPlaceholder: "Search expiry ranges…",
            },
            ...(mode === "all"
              ? [
                  {
                    label: "Payment",
                    icon: Wallet,
                    tone: { text: "text-pink-300", chip: "bg-pink-300" },
                    value: paymentFilter,
                    onChange: reset(setPaymentFilter),
                    options: toOptions(PAYMENT_OPTIONS, (r, value) => value === "all" || r.bucket === value),
                    searchPlaceholder: "Search payment states…",
                  },
                ]
              : []),
          ]}
        />

        {pageRows.length ? (
          <div className="overflow-hidden rounded-2xl border border-[var(--base-border)]">
            <Table className="table-fixed">
              <TableHeader>
                <TableRow className="border-white/10 hover:bg-transparent">
                  {INVENTORY_COLUMNS.map(([label, width]) => (
                    <TableHead key={label} className={cn(tableHeadClass, "truncate px-2.5 tracking-wider", width)}>
                      {label}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {pageRows.map((row, i) => {
                  const m = row.medicine;
                  const rank = (safePage - 1) * PAGE_SIZE + i;
                  const owed = row.bucket === "credit";
                  const stockColor = row.inStock <= 0 ? "text-rose-300" : isCritical(m) ? "text-amber-300" : "text-emerald-300";
                  return (
                    <TableRow key={m.id} className="border-white/8">
                      <TableCell className="px-2.5 py-2.5">
                        <RecordHover
                          lead={<InitialsAvatar name={m.name} className="size-10" />}
                          title={m.name}
                          subtitle={m.supplier_name || "No supplier"}
                          tiles={[
                            ["In stock", trimNumber(row.inStock), stockColor],
                            ["Sold", `${trimNumber(row.sold)} of ${trimNumber(row.received)}`, "text-cyan-300"],
                            ["Paid", formatCurrency(row.paid), "text-emerald-300"],
                            ["Still owed", formatCurrency(row.due), owed ? "text-rose-300" : "text-sky-200"],
                          ]}
                          note={`${categoryName(m.category)} · Batch ${m.batch_number || "—"}`}
                          onOpen={() => setDetail(row)}
                        />
                        <div className="mt-1.5 flex flex-wrap items-center gap-1 sm:pl-[3.125rem]">
                          {mode === "credit" && rank === 0 ? (
                            <Chip className="border-rose-300/60 bg-rose-400/25 px-1.5 py-0 text-[10px] text-rose-50">Pay first</Chip>
                          ) : (
                            <span className="text-xs font-bold tabular-nums text-amber-300">#{rank + 1}</span>
                          )}
                          <span className="max-w-full truncate text-xs text-sky-200">Batch {m.batch_number || "—"}</span>
                          {m.expiry_date ? (
                            <Chip className={cn("px-1.5 py-0 text-[10px]", EXPIRY_TONE_CLASSES[expiryTone(row.days)])}>
                              {expiryLabel(row.days)}
                            </Chip>
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell className="hidden px-2.5 py-2.5 lg:table-cell">
                        <p className="truncate font-semibold text-cyan-300" title={m.supplier_name}>
                          {m.supplier_name || "No supplier"}
                        </p>
                      </TableCell>
                      <TableCell className="px-2.5 py-2.5">
                        <p className={cn("truncate font-display font-bold tabular-nums", stockColor)}>{trimNumber(row.inStock)} in stock</p>
                        <p className="truncate text-xs tabular-nums text-sky-200">
                          {trimNumber(row.sold)} sold of {trimNumber(row.received)}
                          {row.lost ? ` · ${trimNumber(row.lost)} lost` : ""}
                        </p>
                        <QuantityBar row={row} className="mt-1.5" />
                      </TableCell>
                      <TableCell className="px-2.5 py-2.5 text-right">
                        <p className={cn("truncate font-display font-bold tabular-nums", owed ? "text-rose-300" : "text-emerald-300")}>
                          {owed ? `${formatCurrency(row.due)} due` : "Fully paid"}
                        </p>
                        <p className="truncate text-xs tabular-nums text-sky-200" title={`Paid ${formatCurrency(row.paid)}`}>
                          Paid {formatCurrency(row.paid)}
                        </p>
                        <p className="truncate text-xs tabular-nums text-sky-200">of {formatCurrency(row.total)}</p>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        ) : (
          <EmptyState
            icon={copy.icon}
            tint={copy.tint}
            title={baseRows.length ? "No lines match" : mode === "credit" ? "No items on credit" : mode === "paid" ? "No fully paid items yet" : "No inventory lines yet"}
            description={baseRows.length ? "Try another search or filter." : "Items appear here as you register stock."}
          />
        )}

        {totalCount > 0 ? (
          <TablePagination page={safePage} pageSize={PAGE_SIZE} totalCount={totalCount} onPageChange={setPage} itemLabel="lines" />
        ) : null}
      </WorkspacePanel>

      <RecordSheet
        record={detail}
        onClose={() => setDetail(null)}
        view={(row) =>
          lineSheet(row, purchases, stockLosses, suppliers.find((sup) => sup.supplier_name === row.medicine.supplier_name))
        }
      />
    </div>
  );
}
