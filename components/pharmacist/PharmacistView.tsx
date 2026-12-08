"use client";

import { useEffect, useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import type { ColumnDef } from "@tanstack/react-table";
import { AlertTriangle, BadgeDollarSign, BellRing, Boxes, Ban, Package, ReceiptText, Calendar as CalendarIcon, PackageCheck, Pill } from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/chrome/AppShell";
import { ChangePasswordButton } from "@/components/manager/ChangePasswordButton";
import type { AppNotification } from "@/components/chrome/HeaderActions";
import { isCritical, isSellable, readyPacks, soldPacks, trimNumber, unitPrice, type SaleUnit } from "@/lib/packSelling";
import { InventorySection } from "@/components/pharmacist/InventorySection";
import { StatTile } from "@/components/pharmacist/kit";
import { MedicineCatalog } from "@/components/pharmacist/MedicineCatalog";
import { StockedOutSection } from "@/components/pharmacist/StockedOutSection";
import { PharmacistApprovalsSection } from "@/components/pharmacist/PharmacistApprovalsSection";
import { getPharmacistPageMeta, PHARMACIST_NAV, type PharmacistSectionKey } from "@/components/pharmacist/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ReportDataTable } from "@/components/report/ReportDataTable";
import {
  CreateBulkPurchase,
  fetchApprovalRequiredMedicines,
  fetchDiscountRules,
  fetchMedicine,
  fetchPendingSales,
  fetchPurchase,
  fetchQuantitySaleRules,
  fetchStockOuts,
  Logout,
} from "@/lib/actions";
import { formatCurrency } from "@/lib/format";
import type { DiscountRuleData, MedicineData, PendingSaleData, PurchaseData, StockOutData } from "@/lib/actions";
import type { MedicineSaleRuleHint } from "@/components/pharmacist/MedicineCatalog";

const purchaseColumns: ColumnDef<PurchaseData>[] = [
  {
    id: "index",
    header: "#",
    cell: ({ row }) => <span className="font-medium">{row.index + 1}</span>,
  },
  {
    accessorKey: "medicine_name",
    header: "Medicine",
  },
  {
    accessorKey: "quantity",
    header: "Qty",
  },
  {
    accessorKey: "total_price",
    header: "Sale",
    cell: ({ row }) => formatCurrency(row.original.total_price),
  },
  {
    accessorKey: "created_at",
    header: "Date",
    cell: ({ row }) => new Date(row.original.created_at).toLocaleDateString(),
  },
];

export default function PharmacistView() {
  const [pharmacy, setPharmacy] = useState("");
  const [logo, setLogo] = useState("");
  const [agentName, setAgentName] = useState("");
  const [selected, setSelected] = useState<PharmacistSectionKey>("dispenser");
  const [medicines, setMedicines] = useState<MedicineData[]>([]);
  const [sales, setSales] = useState<PurchaseData[]>([]);
  const [stockOuts, setStockOuts] = useState<StockOutData[]>([]);
  const [pendingSales, setPendingSales] = useState<PendingSaleData[]>([]);
  const [discountRules, setDiscountRules] = useState<DiscountRuleData[]>([]);
  const [saleRulesByMedicineId, setSaleRulesByMedicineId] = useState<
    Record<string, MedicineSaleRuleHint>
  >({});
  const [salesDay, setSalesDay] = useState(() => new Date().toISOString().slice(0, 10));
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [loading, setLoading] = useState(false);
  const [salesLoading, setSalesLoading] = useState(false);

  const filteredSales = useMemo(() => {
    return sales.filter((item) => {
      const date = new Date(item.created_at);
      if (Number.isNaN(date.getTime())) return false;
      return date.toISOString().slice(0, 10) === salesDay;
    });
  }, [sales, salesDay]);

  const summary = useMemo(() => {
    const totalSales = filteredSales.reduce((sum, item) => sum + Number(item.total_price), 0);
    const totalItems = filteredSales.reduce((sum, item) => sum + item.quantity, 0);
    const averageSale = filteredSales.length ? totalSales / filteredSales.length : 0;
    return { totalSales, totalItems, averageSale };
  }, [filteredSales]);

  const inventorySummary = useMemo(() => ({
    medicineCount: medicines.filter((item) => isSellable(item)).length,
    totalUnits: medicines.reduce((sum, item) => sum + readyPacks(item), 0),
    criticalCount: medicines.filter((item) => isCritical(item)).length,
  }), [medicines]);

  const loadData = async () => {
    setSalesLoading(true);
    try {
      const [
        medicineData,
        purchaseData,
        pendingSaleData,
        quantityRules,
        approvalRequired,
        discountRuleData,
        stockOutData,
      ] = await Promise.all([
        fetchMedicine(),
        fetchPurchase(),
        fetchPendingSales(),
        fetchQuantitySaleRules(),
        fetchApprovalRequiredMedicines(),
        fetchDiscountRules(),
        fetchStockOuts(),
      ]);
      setStockOuts(stockOutData ?? []);
      setMedicines(medicineData ?? []);
      setSales(purchaseData ?? []);
      setPendingSales(pendingSaleData ?? []);
      setDiscountRules(discountRuleData ?? []);

      const rules: Record<string, MedicineSaleRuleHint> = {};
      for (const rule of quantityRules ?? []) {
        rules[String(rule.medicine_id)] = {
          kind: "quantity_band",
          threshold: rule.threshold,
          final: rule.final,
          unit: rule.unit ?? "pack",
        };
      }
      for (const item of approvalRequired ?? []) {
        rules[String(item.medicine_id)] = { kind: "needs_approval" };
      }
      setSaleRulesByMedicineId(rules);
    } finally {
      setSalesLoading(false);
    }
  };

  useEffect(() => {
    setPharmacy(localStorage.getItem("Pharmacy") ?? "");
    setLogo(localStorage.getItem("Logo") ?? "");
    setAgentName(localStorage.getItem("FullName") || localStorage.getItem("Username") || "");
    void loadData();
  }, []);

  const handleSubmitOrder = async (
    entries: { medicine: MedicineData; quantity: number; saleUnit?: SaleUnit }[],
    customerName?: string,
  ) => {
    const result = await CreateBulkPurchase(
      {
        ...(customerName ? { customer_name: customerName } : {}),
        items: entries.map(({ medicine, quantity, saleUnit = "pack" }) => ({
          medicine_id: Number(medicine.id),
          medicine_name: medicine.name,
          quantity: Number(quantity),
          sale_unit: saleUnit,
          price: unitPrice(medicine, saleUnit),
          total_price: Number(quantity) * unitPrice(medicine, saleUnit),
        })),
      },
      setLoading,
    );
    if (result === undefined) return false;

    if (result.pending) {
      toast.message("Held for manager approval — check Approvals after they respond.");
      setSelected("approvals");
    }

    try {
      await loadData();
    } catch {
      toast.error("Order recorded, but the pharmacist data could not be refreshed.");
    }
    return true;
  };

  const pageMeta = getPharmacistPageMeta(selected);

  // The signed-in agent's own figures for today, shown on the Sold page.
  const myDay = (() => {
    const todayKey = new Date().toDateString();
    const myId = typeof window !== "undefined" ? localStorage.getItem("UserId") : null;
    const mine = sales.filter(
      (p) =>
        new Date(p.created_at).toDateString() === todayKey &&
        (!myId || p.sold_by_id == null || String(p.sold_by_id) === myId),
    );
    const revenue = mine.reduce((s, p) => s + Number(p.total_price), 0);
    const units = mine.reduce((s, p) => s + soldPacks(p), 0);
    return [
      { label: "Your sales today", value: formatCurrency(revenue), icon: BadgeDollarSign, tone: "emerald" as const },
      { label: "Units you sold", value: trimNumber(units), icon: Package, tone: "sky" as const },
      { label: "Your sale lines", value: String(mine.length), icon: ReceiptText, tone: "amber" as const },
    ];
  })();

  const notifications: AppNotification[] = (() => {
    const list: AppNotification[] = [];
    const ready = pendingSales.filter((sale) => sale.status === "awaiting_pharmacist").length;
    if (ready) {
      list.push({ id: `ready-${ready}`, title: `${ready} sale${ready === 1 ? "" : "s"} ready to confirm`, description: "The manager approved them. Confirm quantities to complete the sale.", tone: "emerald", icon: BellRing, target: "approvals" });
    }
    const rejected = pendingSales.filter((sale) => sale.status === "rejected").length;
    if (rejected) {
      list.push({ id: `rejected-${rejected}`, title: `${rejected} sale${rejected === 1 ? "" : "s"} rejected by the manager`, description: "Open Approvals to see the reasons.", tone: "rose", icon: Ban, target: "approvals" });
    }
    const waiting = pendingSales.filter((sale) => sale.status === "awaiting_manager").length;
    if (waiting) {
      list.push({ id: `waiting-${waiting}`, title: `${waiting} sale${waiting === 1 ? "" : "s"} waiting for the manager`, description: "Stock is untouched until they respond.", tone: "amber", icon: BellRing, target: "approvals" });
    }
    const critical = medicines.filter((m) => isCritical(m));
    if (critical.length) {
      list.push({ id: `critical-${critical.map((m) => m.id).join(",")}`, title: `${critical.length} item${critical.length === 1 ? "" : "s"} at critical level`, description: critical.slice(0, 3).map((m) => m.name).join(", ") + (critical.length > 3 ? "…" : ""), tone: "rose", icon: AlertTriangle, target: "inventory" });
    }
    return list;
  })();

  return (
    <AppShell
      pharmacy={pharmacy}
      logo={logo}
      roleLabel="Pharmacist"
      navItems={PHARMACIST_NAV}
      selected={selected}
      onSelect={(key) => setSelected(key as PharmacistSectionKey)}
      onLogout={Logout}
      pageTitle={pageMeta.title}
      userName={agentName}
      userSubtitle="Sales agent"
      showProfile
      headerActions={<ChangePasswordButton />}
      notifications={notifications}
      onRefresh={loadData}
    >
      <div className="mx-auto max-w-7xl space-y-6 pb-8">
        {selected === "dispenser" ? (
          <>
            <section className="relative isolate overflow-hidden rounded-[1.75rem] border border-white/20 bg-[linear-gradient(115deg,#08a473_0%,#0b9ec2_38%,#3b72f6_70%,#8b46f0_100%)] p-5 shadow-[0_28px_70px_-38px_rgba(59,130,246,0.9)] sm:p-6">
              <div aria-hidden className="pointer-events-none absolute -right-12 -top-24 h-56 w-56 rounded-full bg-apex-orange/10 blur-3xl" />
              <div className="relative grid gap-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
                <div className="flex items-start gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/30 bg-white/18 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
                    <Pill className="h-5 w-5" />
                  </div>
                  <div className="space-y-1.5">
                    <p className="text-[0.65rem] font-bold uppercase tracking-[0.24em] text-emerald-100">
                      Pharmacist · Sales counter
                    </p>
                    <h2 className="font-display text-xl font-semibold tracking-tight text-white sm:text-2xl">
                      A clear view of your counter
                    </h2>
                    <p className="max-w-2xl text-sm leading-relaxed text-white/85">
                      Find a medicine, check its stock and place an order.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 sm:gap-3 lg:min-w-100">
                  <div className="rounded-2xl border border-white bg-white shadow-[0_14px_28px_-16px_rgba(5,10,40,0.7)] p-3 sm:p-3.5">
                    <div className="flex items-center gap-1.5 text-slate-800">
                      <PackageCheck className="h-3.5 w-3.5 text-emerald-600" />
                      <span className="text-[0.62rem] font-semibold uppercase tracking-wider sm:text-xs">Ready</span>
                    </div>
                    <p className="mt-2 font-display text-xl font-semibold tabular-nums text-slate-800 sm:text-2xl">
                      {inventorySummary.medicineCount}
                    </p>
                    <p className="mt-0.5 text-[0.65rem] text-slate-500 sm:text-xs">medicines</p>
                  </div>
                  <div className="rounded-2xl border border-white bg-white shadow-[0_14px_28px_-16px_rgba(5,10,40,0.7)] p-3 sm:p-3.5">
                    <div className="flex items-center gap-1.5 text-slate-800">
                      <Boxes className="h-3.5 w-3.5 text-sky-600" />
                      <span className="text-[0.62rem] font-semibold uppercase tracking-wider sm:text-xs">Packs</span>
                    </div>
                    <p className="mt-2 font-display text-xl font-semibold tabular-nums text-slate-800 sm:text-2xl">
                      {inventorySummary.totalUnits.toLocaleString()}
                    </p>
                    <p className="mt-0.5 text-[0.65rem] text-slate-500 sm:text-xs">ready to sell</p>
                  </div>
                  <div className="rounded-2xl border border-amber-200 bg-amber-50 shadow-[0_14px_28px_-16px_rgba(5,10,40,0.7)] p-3 sm:p-3.5">
                    <div className="flex items-center gap-1.5 text-slate-800">
                      <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                      <span className="text-[0.62rem] font-semibold uppercase tracking-wider sm:text-xs">Critical</span>
                    </div>
                    <p className="mt-2 font-display text-xl font-semibold tabular-nums text-amber-700 sm:text-2xl">
                      {inventorySummary.criticalCount}
                    </p>
                    <p className="mt-0.5 text-[0.65rem] text-slate-500 sm:text-xs">at critical level</p>
                  </div>
                </div>
              </div>
            </section>
            <MedicineCatalog
              medicines={medicines}
              selectedCategory={selectedCategory}
              onSelectCategory={setSelectedCategory}
              loading={loading}
              onOrder={handleSubmitOrder}
              onGoToInventory={() => setSelected("inventory")}
              discountRules={discountRules}
              saleRulesByMedicineId={saleRulesByMedicineId}
            />
          </>
        ) : null}

        {selected === "inventory" ? (
          <InventorySection medicines={medicines} loading={loading || salesLoading} onChanged={loadData} />
        ) : null}

        {selected === "stocked_out" ? <StockedOutSection records={stockOuts} medicines={medicines} /> : null}

        {selected === "sold" ? (
          <div className="space-y-6">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-[0.65rem] font-bold uppercase tracking-[0.24em] text-apex-orange-light/80">
                  Pharmacist · Performance
                </p>
                <h2 className="mt-1 font-display text-xl font-semibold tracking-tight text-white sm:text-2xl">
                  Sold at a glance
                </h2>
              </div>
              <p className="text-sm text-white/55">
                Summary for {format(parseISO(salesDay), "PPP")}
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {myDay.map((stat) => (
                <StatTile key={stat.label} icon={stat.icon} tone={stat.tone} label={stat.label} value={stat.value} />
              ))}
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              <Card className="glass panel-glow rounded-[1.5rem] border-apex-orange/15 bg-[linear-gradient(145deg,rgba(16,200,150,0.08),rgb(var(--base-panel-rgb)/0.45)_60%,rgb(var(--base-panel-rgb)/0.65))]">
                <CardContent className="p-5 sm:p-6">
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-white/55">Total revenue</p>
                  <p className="mt-3 font-display text-3xl font-semibold tracking-tight text-apex-orange-light">
                    {formatCurrency(summary.totalSales)}
                  </p>
                </CardContent>
              </Card>
              <Card className="glass panel-glow rounded-[1.5rem] border-sky-300/15 bg-[linear-gradient(145deg,rgba(37,99,235,0.12),rgb(var(--base-panel-rgb)/0.45)_60%,rgb(var(--base-panel-rgb)/0.65))]">
                <CardContent className="p-5 sm:p-6">
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-white/55">Items sold</p>
                  <p className="mt-3 font-display text-3xl font-semibold tracking-tight text-white">
                    {summary.totalItems}
                  </p>
                </CardContent>
              </Card>
              <Card className="glass panel-glow rounded-[1.5rem] border-white/10 bg-[linear-gradient(145deg,rgba(255,255,255,0.045),rgb(var(--base-panel-rgb)/0.45)_60%,rgb(var(--base-panel-rgb)/0.65))]">
                <CardContent className="p-5 sm:p-6">
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-white/55">Average sale</p>
                  <p className="mt-3 font-display text-3xl font-semibold tracking-tight text-white">
                    {formatCurrency(summary.averageSale)}
                  </p>
                </CardContent>
              </Card>
            </div>

            <Card className="glass panel-glow rounded-[1.75rem] border-white/10 p-5 sm:p-6">
              <CardHeader className="px-0 pt-0">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <CardTitle className="font-display text-xl font-semibold tracking-tight sm:text-2xl">Recent sales</CardTitle>
                    <CardDescription className="mt-1 text-white/55">
                      Showing completed sales for{" "}
                      <span className="font-medium text-white/85">
                        {salesDay ? format(parseISO(salesDay), "PPP") : "today"}
                      </span>
                      .
                    </CardDescription>
                  </div>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button type="button" variant="outline" size="sm" className="h-10 gap-2 border-white/12 bg-white/5 text-white/80 hover:bg-white/10 hover:text-white">
                        <CalendarIcon className="h-4 w-4 text-apex-orange-light" />
                        {salesDay ? format(parseISO(salesDay), "PPP") : "Pick a date"}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="end">
                      <Calendar
                        mode="single"
                        selected={salesDay ? parseISO(salesDay) : undefined}
                        onSelect={(date) => {
                          if (!date) return;
                          setSalesDay(format(date, "yyyy-MM-dd"));
                        }}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>
              </CardHeader>
              <CardContent className="px-0 pb-0">
                {salesLoading ? (
                  <div className="rounded-2xl border border-white/10 bg-white/4 p-5 text-sm text-white/60">
                    Loading sales…
                  </div>
                ) : (
                  <ReportDataTable columns={purchaseColumns} data={filteredSales} searchColumnId="medicine_name" />
                )}
              </CardContent>
            </Card>
          </div>
        ) : null}

        {selected === "approvals" ? (
          <PharmacistApprovalsSection
            pendingSales={pendingSales}
            loading={loading || salesLoading}
            onRefresh={loadData}
          />
        ) : null}
      </div>
    </AppShell>
  );
}
