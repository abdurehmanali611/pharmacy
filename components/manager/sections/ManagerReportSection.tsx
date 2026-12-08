"use client";

import { useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import type { ColumnDef } from "@tanstack/react-table";
import { Bar, BarChart, CartesianGrid, LabelList, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  AlertTriangle,
  BadgeDollarSign,
  CalendarClock,
  HandCoins,
  Hourglass,
  PackageX,
  Rocket,
  Snail,
  TimerOff,
  TrendingUp,
  Trophy,
  Wallet,
} from "lucide-react";

import { DateFilterPicker } from "@/components/manager/DateFilterPicker";
import { ManagerAnalyticsCharts } from "@/components/manager/ManagerAnalyticsCharts";
import { PharmacyHealthOverview } from "@/components/manager/PharmacyHealthOverview";
import { ExportMenu } from "@/components/manager/ExportMenu";
import { ReportRuleImpact } from "@/components/manager/ReportRuleImpact";
import { CreditLedger } from "@/components/manager/report/CreditLedger";
import { ExpiryWatch } from "@/components/manager/report/ExpiryWatch";
import { Chip, EmptyState, SectionTitle } from "@/components/manager/kit";
import { WorkspacePanel, WorkspaceSectionHeader, WorkspaceStat } from "@/components/manager/workspace";
import { ReportDataTable } from "@/components/report/ReportDataTable";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import type {
  CashoutData,
  InvoiceData,
  MedicineData,
  PendingSaleData,
  PurchaseData,
  StockLossData,
  SupplierData,
} from "@/lib/actions";
import { formatCurrency } from "@/lib/format";
import {
  creditDue,
  daysToExpiry,
  EXPIRY_TONE_CLASSES,
  expiryLabel,
  expiryTone,
  paidAmount,
  stockCostValue,
  toNumber,
  totalCost,
} from "@/lib/inventory";
import { cn } from "@/lib/utils";
import { soldPacks, stockStatus, trimNumber } from "@/lib/packSelling";

const purchaseColumns: ColumnDef<PurchaseData>[] = [
  {
    accessorKey: "medicine_name",
    header: "Medicine",
    cell: ({ row }) => <span className="font-bold text-white">{row.original.medicine_name}</span>,
  },
  {
    accessorKey: "quantity",
    header: "Qty",
    cell: ({ row }) => <span className="font-bold text-cyan-300">{row.original.quantity}</span>,
  },
  {
    accessorKey: "total_price",
    header: "Revenue",
    cell: ({ row }) => <span className="font-bold text-emerald-300">{formatCurrency(row.original.total_price)}</span>,
  },
  {
    accessorKey: "profit",
    header: "Profit",
    cell: ({ row }) => <span className="font-bold text-lime-300">{formatCurrency(row.original.profit)}</span>,
  },
  {
    accessorKey: "created_at",
    header: "Date",
    cell: ({ row }) => <span className="text-sky-200">{new Date(row.original.created_at).toLocaleDateString()}</span>,
  },
];

export type ReportPeriod = "daily" | "monthly" | "quarterly" | "half-year" | "annually";

/** First and last day of the chosen period, plus a short label for headings. */
export function reportPeriodBounds(
  reportMode: ReportPeriod,
  reportDay: string,
  reportMonth: string,
  reportYear: string,
  reportQuarter: string,
  reportHalf: string,
) {
  const year = Number(reportYear) || new Date().getFullYear();
  const [dy, dm, dd] = reportDay.split("-").map(Number);
  const [my, mm] = reportMonth.split("-").map(Number);
  const month = (y: number, m: number) => new Date(y, m, 1);
  switch (reportMode) {
    case "daily":
      return { hourly: true, start: new Date(dy, dm - 1, dd), end: new Date(dy, dm - 1, dd), label: format(new Date(dy, dm - 1, dd), "PP") };
    case "monthly":
      return { hourly: false, start: month(my, mm - 1), end: new Date(my, mm, 0), label: format(month(my, mm - 1), "MMMM yyyy") };
    case "quarterly": {
      const q = Number(reportQuarter) || 1;
      return { hourly: false, start: month(year, (q - 1) * 3), end: new Date(year, q * 3, 0), label: `Q${q} ${year}` };
    }
    case "half-year": {
      const h = Number(reportHalf) || 1;
      return { hourly: false, start: month(year, (h - 1) * 6), end: new Date(year, h * 6, 0), label: `${h === 1 ? "first" : "second"} half of ${year}` };
    }
    case "annually":
      return { hourly: false, start: new Date(year, 0, 1), end: new Date(year, 11, 31), label: String(year) };
  }
}

export function matchesReportPeriod(
  createdAt: string,
  reportMode: ReportPeriod,
  reportDay: string,
  reportMonth: string,
  reportYear: string,
  reportQuarter: string,
  reportHalf: string,
) {
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return false;
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + 1;
  switch (reportMode) {
    case "daily":
      return date.toISOString().slice(0, 10) === reportDay;
    case "monthly":
      return date.toISOString().slice(0, 7) === reportMonth;
    case "quarterly":
      return String(year) === reportYear && String(Math.ceil(month / 3)) === reportQuarter;
    case "half-year":
      return String(year) === reportYear && String(month <= 6 ? 1 : 2) === reportHalf;
    case "annually":
      return String(year) === reportYear;
  }
}

export function ReportPeriodFilter({
  reportMode,
  reportDay,
  reportMonth,
  reportYear,
  reportQuarter,
  reportHalf,
  yearOptions,
  onModeChange,
  onDayChange,
  onMonthChange,
  onYearChange,
  onQuarterChange,
  onHalfChange,
}: {
  reportMode: ReportPeriod;
  reportDay: string;
  reportMonth: string;
  reportYear: string;
  reportQuarter: string;
  reportHalf: string;
  yearOptions: ComboboxOption[];
  onModeChange: (mode: ReportPeriod) => void;
  onDayChange: (value: string) => void;
  onMonthChange: (value: string) => void;
  onYearChange: (value: string) => void;
  onQuarterChange: (value: string) => void;
  onHalfChange: (value: string) => void;
}) {
  const periodOptions: ComboboxOption[] = [
    { value: "daily", label: "Daily" },
    { value: "monthly", label: "Monthly" },
    { value: "quarterly", label: "Quarterly" },
    { value: "half-year", label: "Half-year" },
    { value: "annually", label: "Annually" },
  ];
  const subdivisionOptions: ComboboxOption[] =
    reportMode === "quarterly"
      ? [1, 2, 3, 4].map((quarter) => ({ value: String(quarter), label: `Quarter ${quarter}` }))
      : [
          { value: "1", label: "First half (Jan–Jun)" },
          { value: "2", label: "Second half (Jul–Dec)" },
        ];

  return (
    <div className="flex flex-wrap items-center justify-end gap-3">
      {reportMode === "daily" ? (
        <DateFilterPicker value={reportDay} onChange={onDayChange} placeholder="Pick a day" />
      ) : reportMode === "monthly" ? (
        <DateFilterPicker value={reportMonth} onChange={onMonthChange} placeholder="Pick a month" granularity="month" />
      ) : (
        <div className="flex flex-wrap items-center justify-end gap-3">
          {reportMode !== "annually" ? (
            <Combobox
              value={reportMode === "quarterly" ? reportQuarter : reportHalf}
              onChange={reportMode === "quarterly" ? onQuarterChange : onHalfChange}
              options={subdivisionOptions}
              placeholder={reportMode === "quarterly" ? "Choose quarter" : "Choose half"}
              className="min-w-48"
            />
          ) : null}
          <Combobox
            value={reportYear}
            onChange={onYearChange}
            options={yearOptions}
            placeholder="Choose year"
            searchPlaceholder="Search years..."
            className="w-36"
          />
        </div>
      )}
      <Combobox
        value={reportMode}
        onChange={(value) => onModeChange(value as ReportPeriod)}
        options={periodOptions}
        placeholder="Choose period"
        searchPlaceholder="Search periods..."
        className="w-44"
      />
    </div>
  );
}

/** One tall KPI card in the horizontally scrolling strip. */
function KpiCard({
  label,
  value,
  hint,
  detail,
  icon: Icon,
  tint,
}: {
  label: string;
  value: string;
  hint?: string;
  detail?: string;
  icon: typeof Wallet;
  tint: string;
}) {
  return (
    <div
      className={cn(
        "workspace-inner-surface solid-tile relative flex min-h-40 w-64 shrink-0 snap-start flex-col justify-between p-4",
        tint,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="tint-text text-[0.65rem] font-bold uppercase tracking-[0.14em]">{label}</p>
        <span className="tint-icon flex h-10 w-10 shrink-0 items-center justify-center rounded-xl">
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <div className="mt-3">
        <p className="truncate font-display text-2xl font-bold tracking-tight text-white" title={value}>
          {value}
        </p>
        {hint ? <p className="mt-1 truncate text-sm font-semibold text-white/80">{hint}</p> : null}
      </div>
      {detail ? <p className="mt-2 truncate text-xs text-white/55">{detail}</p> : null}
    </div>
  );
}

export function ManagerReportSection({
  medicines,
  purchases,
  suppliers,
  invoices,
  cashouts,
  stockLosses,
  pendingSales,
  ruleCounts,
}: {
  medicines: MedicineData[];
  purchases: PurchaseData[];
  suppliers: SupplierData[];
  invoices: InvoiceData[];
  cashouts: CashoutData[];
  stockLosses: StockLossData[];
  pendingSales: PendingSaleData[];
  ruleCounts: { quantity: number; approval: number; discount: number };
}) {
  const getExpiryLevel = (expiryDate?: string | null) => {
    const tone = expiryTone(daysToExpiry(expiryDate));
    if (tone === "none") return "none" as const;
    if (tone === "expired") return "expired" as const;
    if (tone === "red") return "soon" as const;
    return "ok" as const;
  };
  const getStockLevel = (medicine: MedicineData) => stockStatus(medicine);

  const [reportMode, setReportMode] = useState<ReportPeriod>("daily");
  const [reportDay, setReportDay] = useState(() => new Date().toISOString().slice(0, 10));
  const [reportMonth, setReportMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [reportYear, setReportYear] = useState(() => String(new Date().getFullYear()));
  const [reportQuarter, setReportQuarter] = useState(() => String(Math.ceil((new Date().getMonth() + 1) / 3)));
  const [reportHalf, setReportHalf] = useState(() => (new Date().getMonth() < 6 ? "1" : "2"));

  const yearOptions = useMemo(() => {
    const years = new Set([new Date().getFullYear()]);
    for (const item of [...purchases, ...cashouts, ...stockLosses]) {
      const year = new Date(item.created_at).getUTCFullYear();
      if (Number.isFinite(year)) years.add(year);
    }
    return [...years].sort((a, b) => b - a).map((year) => ({ value: String(year), label: String(year) }));
  }, [cashouts, purchases, stockLosses]);

  const inPeriod = (createdAt: string) =>
    matchesReportPeriod(createdAt, reportMode, reportDay, reportMonth, reportYear, reportQuarter, reportHalf);

  const filteredPurchases = useMemo(
    () => purchases.filter((item) => inPeriod(item.created_at)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [purchases, reportDay, reportHalf, reportMode, reportMonth, reportQuarter, reportYear],
  );
  const filteredCashouts = useMemo(
    () => cashouts.filter((item) => inPeriod(item.created_at)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cashouts, reportDay, reportHalf, reportMode, reportMonth, reportQuarter, reportYear],
  );
  const filteredLosses = useMemo(
    () => stockLosses.filter((item) => item.kind !== "recall" && inPeriod(item.created_at)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [stockLosses, reportDay, reportHalf, reportMode, reportMonth, reportQuarter, reportYear],
  );

  // Recalls went back to the supplier, so they are listed apart from losses.
  const filteredRecalls = stockLosses.filter((item) => item.kind === "recall" && inPeriod(item.created_at));
  const recallValue = filteredRecalls.reduce((sum, item) => sum + Number(item.value || 0), 0);

  const filteredPending = useMemo(
    () => pendingSales.filter((item) => inPeriod(item.created_at)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pendingSales, reportDay, reportHalf, reportMode, reportMonth, reportQuarter, reportYear],
  );

  const overview = useMemo(() => {
    const totalSales = filteredPurchases.reduce((sum, item) => sum + toNumber(item.total_price), 0);
    const totalProfit = filteredPurchases.reduce((sum, item) => sum + toNumber(item.profit), 0);
    const totalUnits = Math.round(filteredPurchases.reduce((sum, item) => sum + soldPacks(item), 0) * 100) / 100;
    const totalCashout = filteredCashouts.reduce((sum, item) => sum + toNumber(item.amount), 0);
    return { totalSales, totalProfit, totalUnits, totalCashout, net: totalProfit - totalCashout };
  }, [filteredCashouts, filteredPurchases]);

  // Sales per medicine name in the chosen period, with the stock still on hand.
  const movement = useMemo(() => {
    const sold = new Map<string, { qty: number; revenue: number }>();
    for (const p of filteredPurchases) {
      const key = p.medicine_name;
      const row = sold.get(key) ?? { qty: 0, revenue: 0 };
      row.qty += soldPacks(p);
      row.revenue += toNumber(p.total_price);
      sold.set(key, row);
    }
    const stock = new Map<string, number>();
    for (const m of medicines) stock.set(m.name, (stock.get(m.name) ?? 0) + toNumber(m.quantity));

    const fastList = [...sold.entries()].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.qty - a.qty);
    const slowList = [...stock.entries()]
      .filter(([, qty]) => qty > 0)
      .map(([name, inStock]) => ({ name, inStock, qty: sold.get(name)?.qty ?? 0 }))
      .sort((a, b) => a.qty - b.qty || b.inStock - a.inStock);
    return { fastList, slowList };
  }, [filteredPurchases, medicines]);

  const fast = movement.fastList[0];
  const slow = movement.slowList[0];

  const expiryRows = useMemo(
    () =>
      medicines
        .filter((m) => toNumber(m.quantity) > 0 && m.expiry_date)
        .map((m) => {
          const days = daysToExpiry(m.expiry_date);
          return { m, days, tone: expiryTone(days), value: stockCostValue(m) };
        })
        .sort((a, b) => (a.days ?? 9999) - (b.days ?? 9999)),
    [medicines],
  );
  const expiredRows = expiryRows.filter((r) => r.tone === "expired");
  const liveRows = expiryRows.filter((r) => r.tone !== "expired");
  const nearRows = liveRows.filter((r) => r.tone === "red" || r.tone === "yellow");

  const sumValue = (rows: { value: number }[]) => rows.reduce((s, r) => s + r.value, 0);
  const nearValue = sumValue(nearRows);
  const expiredValue = sumValue(expiredRows);

  const lossQty = filteredLosses.reduce((s, l) => s + toNumber(l.quantity), 0);
  const lossValue = filteredLosses.reduce((s, l) => s + toNumber(l.value), 0);

  const creditLines = useMemo(
    () =>
      medicines
        .filter((m) => creditDue(m) > 0.01)
        .sort((a, b) => new Date(a.created_at ?? 0).getTime() - new Date(b.created_at ?? 0).getTime()),
    [medicines],
  );
  const totalCredit = creditLines.reduce((s, m) => s + creditDue(m), 0);

  const periodUnpaid = invoices.filter((invoice) => invoice.invoice_status === "unpaid" && inPeriod(invoice.invoice_date || invoice.created_at));
  const periodUnpaidTotal = periodUnpaid.reduce((s, i) => s + toNumber(i.invoice_amount), 0);
  const topSellers = [...movement.fastList].sort((a, b) => b.revenue - a.revenue).slice(0, 5);

  return (
    <div className="space-y-5">
      <WorkspacePanel>
        <WorkspaceSectionHeader
          title="Analytics command center"
          description="Sales, credit, expiry and losses at a glance."
          action={
            <ExportMenu
              build={() => {
                const period = reportPeriodBounds(reportMode, reportDay, reportMonth, reportYear, reportQuarter, reportHalf).label;
                const day = (value?: string | null) => String(value ?? "").slice(0, 10);
                return {
                  fileName: `report-${period}`,
                  title: "Pharmacy report",
                  subtitle: `Period: ${period}`,
                  summary: [
                    ["Total sales", overview.totalSales],
                    ["Profit", overview.totalProfit],
                    ["Units sold", overview.totalUnits],
                    ["Cashouts", overview.totalCashout],
                    ["Net after cashout", overview.net],
                    ["Credit owed to suppliers", totalCredit],
                    ["Near-expiry stock (at cost)", nearValue],
                    ["Expired stock (at cost)", expiredValue],
                    ["Damaged / wasted (at cost)", lossValue],
                    ["Recalled to suppliers (at cost)", recallValue],
                    ["Credit invoices in period", periodUnpaidTotal],
                  ],
                  sections: [
                    {
                      name: "Sales",
                      heading: "Sales in this period",
                      columns: [
                        { header: "Date" },
                        { header: "Medicine" },
                        { header: "Sold by" },
                        { header: "Customer" },
                        { header: "Qty", kind: "number" },
                        { header: "Sold as" },
                        { header: "Discount %", kind: "number" },
                        { header: "Total", kind: "money" },
                        { header: "Profit", kind: "money" },
                      ],
                      rows: filteredPurchases.map((p) => [
                        day(p.created_at),
                        p.medicine_name,
                        p.sold_by_name ?? "",
                        p.customer_name ?? "",
                        toNumber(p.quantity),
                        p.unit_name ?? "",
                        toNumber(p.discount_percent),
                        toNumber(p.total_price),
                        toNumber(p.profit),
                      ]),
                      totals: ["Total", "", "", "", "", "", "", overview.totalSales, overview.totalProfit],
                    },
                    {
                      name: "Top sellers",
                      heading: "Top sellers by revenue",
                      columns: [{ header: "Medicine" }, { header: "Units sold", kind: "number" }, { header: "Revenue", kind: "money" }],
                      rows: [...movement.fastList].sort((a, b) => b.revenue - a.revenue).slice(0, 15).map((t) => [t.name, t.qty, t.revenue]),
                    },
                    {
                      name: "Slow movers",
                      heading: "Slowest movers still in stock",
                      columns: [{ header: "Medicine" }, { header: "Units sold", kind: "number" }, { header: "In stock", kind: "number" }],
                      rows: movement.slowList.slice(0, 15).map((m) => [m.name, m.qty, m.inStock]),
                    },
                    {
                      name: "Credit",
                      heading: "Credit owed to suppliers (oldest first)",
                      columns: [
                        { header: "Medicine" },
                        { header: "Supplier" },
                        { header: "Since" },
                        { header: "Total cost", kind: "money" },
                        { header: "Paid", kind: "money" },
                        { header: "Owed", kind: "money" },
                      ],
                      rows: creditLines.map((m) => [m.name, m.supplier_name ?? "", day(m.created_at), totalCost(m), paidAmount(m), creditDue(m)]),
                      totals: ["Total", "", "", "", "", totalCredit],
                    },
                    {
                      name: "Expiry",
                      heading: "Expired and near-expiry stock",
                      columns: [
                        { header: "Medicine" },
                        { header: "Batch" },
                        { header: "Expiry" },
                        { header: "Status" },
                        { header: "In stock", kind: "number" },
                        { header: "Value at cost", kind: "money" },
                      ],
                      rows: [...expiredRows, ...nearRows].map((r) => [
                        r.m.name,
                        r.m.batch_number ?? "",
                        day(r.m.expiry_date),
                        r.tone === "expired" ? "Expired" : "Expires soon",
                        toNumber(r.m.quantity),
                        r.value,
                      ]),
                    },
                    {
                      name: "Damaged and wasted",
                      heading: "Damaged / wasted stock",
                      columns: [
                        { header: "Date" },
                        { header: "Medicine" },
                        { header: "Batch" },
                        { header: "Qty", kind: "number" },
                        { header: "Value", kind: "money" },
                        { header: "Note" },
                      ],
                      rows: filteredLosses.map((l) => [day(l.created_at), l.medicine_name, l.batch_number ?? "", toNumber(l.quantity), toNumber(l.value), l.note ?? ""]),
                      totals: ["Total", "", "", lossQty, lossValue, ""],
                    },
                    {
                      name: "Recalls",
                      heading: "Recalled to suppliers",
                      columns: [
                        { header: "Date" },
                        { header: "Medicine" },
                        { header: "Batch" },
                        { header: "Qty", kind: "number" },
                        { header: "Value", kind: "money" },
                        { header: "Note" },
                      ],
                      rows: filteredRecalls.map((l) => [day(l.created_at), l.medicine_name, l.batch_number ?? "", toNumber(l.quantity), toNumber(l.value), l.note ?? ""]),
                    },
                    {
                      name: "Cashouts",
                      heading: "Cashouts in this period",
                      columns: [{ header: "Date" }, { header: "Reason" }, { header: "Amount", kind: "money" }],
                      rows: filteredCashouts.map((x) => [day(x.created_at), x.reason, toNumber(x.amount)]),
                      totals: ["Total", "", overview.totalCashout],
                    },
                  ],
                };
              }}
            />
          }
        />
        <div className="space-y-5 p-4 sm:p-6">
          <ReportPeriodFilter
            reportMode={reportMode}
            reportDay={reportDay}
            reportMonth={reportMonth}
            reportYear={reportYear}
            reportQuarter={reportQuarter}
            reportHalf={reportHalf}
            yearOptions={yearOptions}
            onModeChange={setReportMode}
            onDayChange={setReportDay}
            onMonthChange={setReportMonth}
            onYearChange={setReportYear}
            onQuarterChange={setReportQuarter}
            onHalfChange={setReportHalf}
          />

          <div className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-3">
            <KpiCard
              label="Total sales"
              value={formatCurrency(overview.totalSales)}
              hint={`${trimNumber(overview.totalUnits)} units sold`}
              detail={`${filteredPurchases.length} sale line${filteredPurchases.length === 1 ? "" : "s"} in this period`}
              icon={BadgeDollarSign}
              tint="tint-violet"
            />
            <KpiCard
              label="Total credit amount"
              value={formatCurrency(totalCredit)}
              hint={`${creditLines.length} credit line${creditLines.length === 1 ? "" : "s"}`}
              detail={creditLines[0] ? `Oldest: ${creditLines[0].name}` : "Nothing owed to suppliers"}
              icon={HandCoins}
              tint="tint-rose"
            />
            <KpiCard
              label="Fast moving"
              value={fast ? fast.name : "—"}
              hint={fast ? `${fast.qty} sold` : "No sales yet"}
              detail={fast ? `${formatCurrency(fast.revenue)} revenue` : undefined}
              icon={Rocket}
              tint="tint-emerald"
            />
            <KpiCard
              label="Slow moving"
              value={slow ? slow.name : "—"}
              hint={slow ? `${slow.qty} sold · ${slow.inStock} in stock` : "No stock"}
              detail={slow ? "Lowest sales among stocked items" : undefined}
              icon={Snail}
              tint="tint-amber"
            />
            <KpiCard
              label="Near expire (≤ 3 mo)"
              value={formatCurrency(nearValue)}
              hint={`${nearRows.length} item${nearRows.length === 1 ? "" : "s"} · at cost`}
              detail="Money tied up in stock expiring soon"
              icon={Hourglass}
              tint="tint-orange"
            />
            <KpiCard
              label="Expired"
              value={formatCurrency(expiredValue)}
              hint={`${expiredRows.length} item${expiredRows.length === 1 ? "" : "s"} · at cost`}
              detail="Expired stock still on the shelf"
              icon={TimerOff}
              tint="tint-pink"
            />
            <KpiCard
              label="Damaged / wasted"
              value={formatCurrency(lossValue)}
              hint={`${lossQty} unit${lossQty === 1 ? "" : "s"} · ${filteredLosses.length} record${filteredLosses.length === 1 ? "" : "s"}`}
              detail="Written off in this period"
              icon={PackageX}
              tint="tint-fuchsia"
            />
            <KpiCard
              label="Profit"
              value={formatCurrency(overview.totalProfit)}
              hint={`Net after cashout ${formatCurrency(overview.net)}`}
              detail={`Cashouts ${formatCurrency(overview.totalCashout)}`}
              icon={TrendingUp}
              tint="tint-cyan"
            />
          </div>
        </div>
      </WorkspacePanel>

      <PharmacyHealthOverview
        purchases={filteredPurchases}
        medicines={medicines}
        period={reportPeriodBounds(reportMode, reportDay, reportMonth, reportYear, reportQuarter, reportHalf)}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <WorkspaceStat label="Units sold" value={trimNumber(overview.totalUnits)} icon={Wallet} hint={`${filteredPurchases.length} sale line${filteredPurchases.length === 1 ? "" : "s"}`} />
        <WorkspaceStat label="Cost of goods sold" value={formatCurrency(overview.totalSales - overview.totalProfit)} icon={BadgeDollarSign} hint="What the sold stock cost" />
        <WorkspaceStat label="Profit margin" value={`${overview.totalSales > 0 ? ((overview.totalProfit / overview.totalSales) * 100).toFixed(1) : "0.0"}%`} icon={TrendingUp} hint={`Profit ${formatCurrency(overview.totalProfit)}`} />
        <WorkspaceStat label="Credit invoices" value={formatCurrency(periodUnpaidTotal)} icon={AlertTriangle} hint={`${periodUnpaid.length} invoice${periodUnpaid.length === 1 ? "" : "s"} dated in this period`} />
      </div>

      <ReportRuleImpact purchases={filteredPurchases} pendingSales={filteredPending} ruleCounts={ruleCounts} />

      <ExpiryWatch rows={liveRows} />

      <div className="grid gap-5 xl:grid-cols-2">
        {/* Expired */}
        <WorkspacePanel className="space-y-5 p-5 sm:p-6">
          <SectionTitle
            icon={TimerOff}
            tint="pink"
            title="Expired items"
            subtitle={`${expiredRows.length} item${expiredRows.length === 1 ? "" : "s"} · ${formatCurrency(expiredValue)} at cost`}
          />
          {expiredRows.length ? (
            <div className="max-h-96 space-y-2 overflow-auto pr-1">
              {expiredRows.map(({ m, days, value }) => (
                <div key={m.id} className="flex items-center justify-between gap-3 rounded-2xl border border-red-300/30 bg-red-400/8 p-3">
                  <div className="min-w-0">
                    <p className="truncate font-bold text-white">{m.name}</p>
                    <p className="mt-0.5 text-xs text-white/60">
                      Batch {m.batch_number || "—"} · expired {m.expiry_date ? format(parseISO(m.expiry_date), "PP") : ""}
                    </p>
                    <p className="mt-0.5 text-xs text-white/50">{m.supplier_name || "No supplier"}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <Chip className={EXPIRY_TONE_CLASSES.expired}>{expiryLabel(days)}</Chip>
                    <p className="mt-1 text-xs tabular-nums text-white/70">{toNumber(m.quantity)} units</p>
                    <p className="text-sm font-bold tabular-nums text-rose-300">{formatCurrency(value)}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState icon={TimerOff} tint="emerald" title="No expired stock" description="Everything on the shelf is still in date." />
          )}
        </WorkspacePanel>

        {/* Damaged / wasted */}
        <WorkspacePanel className="space-y-5 p-5 sm:p-6">
          <SectionTitle
            icon={PackageX}
            tint="fuchsia"
            title="Damaged / recalled"
            subtitle={`Damaged ${lossQty} units · ${formatCurrency(lossValue)} · Recalled ${formatCurrency(recallValue)}`}
          />
          {filteredLosses.length || filteredRecalls.length ? (
            <div className="max-h-96 space-y-2 overflow-auto pr-1">
              {[...filteredLosses, ...filteredRecalls].map((l) => (
                <div key={l.id} className="flex items-center justify-between gap-3 rounded-2xl border border-fuchsia-300/30 bg-fuchsia-400/8 p-3">
                  <div className="min-w-0">
                    <p className="truncate font-bold text-white">
                      {l.medicine_name}
                      {l.kind === "recall" ? <span className="ml-2 rounded-full border border-sky-300/40 bg-sky-400/15 px-2 py-0.5 text-[0.62rem] uppercase tracking-wider text-sky-100">Recall</span> : null}
                    </p>
                    <p className="mt-0.5 text-xs text-white/60">
                      Batch {l.batch_number || "—"} · {format(new Date(l.created_at), "PP p")}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-white/50">
                      {l.note ? `“${l.note}”` : "No note"}
                      {l.recorded_by ? ` · by ${l.recorded_by}` : ""}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <Chip className="border-fuchsia-300/50 bg-fuchsia-400/20 text-fuchsia-100">{l.quantity} units</Chip>
                    <p className="mt-1 text-sm font-bold tabular-nums text-rose-300">{formatCurrency(toNumber(l.value))}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState icon={PackageX} tint="fuchsia" title="Nothing removed" description="No damage, wastage or recalls in this period." />
          )}
        </WorkspacePanel>
      </div>

      <CreditLedger lines={creditLines} />

      {/* Sales intelligence */}
      <WorkspacePanel className="space-y-5 p-5 sm:p-6">
        <SectionTitle
          icon={Trophy}
          tint="violet"
          title="Sales intelligence"
          subtitle="Revenue, stock health and best sellers for the period"
        />
        <ManagerAnalyticsCharts
          purchases={filteredPurchases}
          medicines={medicines}
          getStockLevel={getStockLevel}
          getExpiryLevel={getExpiryLevel}
        />
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="space-y-3 rounded-2xl border border-violet-300/25 bg-violet-400/5 p-4">
            <p className="text-[0.65rem] font-bold uppercase tracking-[0.16em] text-violet-200">Top sellers by revenue</p>
            {topSellers.length ? (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={topSellers.map((t) => ({ name: t.name, revenue: t.revenue, qty: t.qty }))} margin={{ top: 18, right: 8, left: 0, bottom: 4 }}>
                    <defs>
                      <linearGradient id="topSellerBar" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#fb8072" />
                        <stop offset="100%" stopColor="#059669" />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="rgba(255,255,255,0.08)" vertical={false} />
                    <XAxis dataKey="name" tick={{ fill: "var(--base-chart-text)", fontSize: 11 }} tickLine={false} axisLine={false} interval={0} tickFormatter={(v: string) => (v.length > 11 ? `${v.slice(0, 10)}…` : v)} />
                    <YAxis tick={{ fill: "var(--base-chart-text)", fontSize: 10 }} tickLine={false} axisLine={false} width={46} tickFormatter={(v) => (Math.abs(Number(v)) >= 1000 ? `${Math.round(Number(v) / 100) / 10}k` : `${v}`)} />
                    <Tooltip
                      cursor={{ fill: "rgba(16,200,150,0.12)" }}
                      contentStyle={{ background: "var(--base-panel)", border: "1px solid rgba(16,200,150,0.4)", borderRadius: 12 }}
                      formatter={(value, _name, item) => [`${formatCurrency(Number(value))} · ${(item?.payload as { qty: number }).qty} units`, "Revenue"]}
                    />
                    <Bar dataKey="revenue" fill="url(#topSellerBar)" radius={[10, 10, 0, 0]} maxBarSize={56}>
                      <LabelList dataKey="revenue" position="top" fill="#e0f2fe" fontSize={10} formatter={(v) => formatCurrency(Number(v))} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-white/15 p-4 text-sm text-white/55">No sales in this period.</p>
            )}
          </div>

          <div className="space-y-3 rounded-2xl border border-amber-300/25 bg-amber-400/5 p-4">
            <p className="text-[0.65rem] font-bold uppercase tracking-[0.16em] text-amber-200">Slowest movers still in stock</p>
            {movement.slowList.length ? (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={movement.slowList.slice(0, 5).map((m) => ({ name: m.name, sold: m.qty, inStock: m.inStock }))} margin={{ top: 18, right: 8, left: 0, bottom: 4 }}>
                    <defs>
                      <linearGradient id="slowSoldBar" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#fbbf24" />
                        <stop offset="100%" stopColor="#f97316" />
                      </linearGradient>
                      <linearGradient id="slowStockBar" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#34d399" />
                        <stop offset="100%" stopColor="#06b6d4" />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="rgba(255,255,255,0.08)" vertical={false} />
                    <XAxis dataKey="name" tick={{ fill: "var(--base-chart-text)", fontSize: 11 }} tickLine={false} axisLine={false} interval={0} tickFormatter={(v: string) => (v.length > 11 ? `${v.slice(0, 10)}…` : v)} />
                    <YAxis tick={{ fill: "var(--base-chart-text)", fontSize: 10 }} tickLine={false} axisLine={false} width={34} allowDecimals={false} />
                    <Tooltip
                      cursor={{ fill: "rgba(251,191,36,0.1)" }}
                      contentStyle={{ background: "var(--base-panel)", border: "1px solid rgba(251,191,36,0.4)", borderRadius: 12 }}
                    />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="sold" name="Sold" fill="url(#slowSoldBar)" radius={[8, 8, 0, 0]} maxBarSize={30}>
                      <LabelList dataKey="sold" position="top" fill="#fde68a" fontSize={10} />
                    </Bar>
                    <Bar dataKey="inStock" name="In stock" fill="url(#slowStockBar)" radius={[8, 8, 0, 0]} maxBarSize={30}>
                      <LabelList dataKey="inStock" position="top" fill="#a7f3d0" fontSize={10} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-white/15 p-4 text-sm text-white/55">No stocked items.</p>
            )}
          </div>
        </div>
        <div>
          <p className="mb-3 text-[0.65rem] font-bold uppercase tracking-[0.16em] text-violet-200">Sales ledger</p>
          <ReportDataTable columns={purchaseColumns} data={filteredPurchases} searchColumnId="medicine_name" />
        </div>
      </WorkspacePanel>

      <p className="px-1 text-xs text-white/40">
        {suppliers.length} suppliers · {medicines.length} stock lines tracked. Credit and expiry figures reflect current stock;
        sales, profit and write-offs follow the selected period.
      </p>
    </div>
  );
}
