"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { format, parseISO } from "date-fns";
import {
  Layers,
  LayoutGrid,
  Package,
  Pill,
  Plus,
  Search,
  ChevronDown,
  ShieldAlert,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { toast } from "sonner";

import { ConfirmDeleteButton } from "@/components/manager/ConfirmDeleteButton";
import { AddLineBar, EmptyState, LineNumber, tableHeadClass } from "@/components/manager/kit";
import { DetailBlock } from "@/components/manager/report/CreditMedicine";
import { addButtonClass, FormDialog, Headline, RecordHover, RecordSheet } from "@/components/manager/report/RecordDetail";
import { paginateItems, TablePagination } from "@/components/manager/TablePagination";
import {
  WorkspaceModuleHeader,
  workspaceInnerPanelClass,
  workspacePanelClass,
} from "@/components/manager/workspace";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Combobox, MultiCombobox, type ComboboxOption } from "@/components/ui/combobox";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DRUG_CATEGORIES } from "@/constants";
import {
  createBulkApprovalRequired,
  createBulkQuantitySaleRules,
  deleteApprovalRequiredMedicine,
  deleteQuantitySaleRule,
  type ApprovalRequiredMedicineData,
  type MedicineData,
  type QuantitySaleRuleData,
} from "@/lib/actions";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import { isSplittable, looseName, packName, plural, stockStatus, stockText } from "@/lib/packSelling";

type RuleLine = {
  id: string;
  medicine_ids: string[];
  threshold: string;
  final: string;
  /** What threshold / final count: whole packs, or loose units (tablets...). */
  unit: "pack" | "loose";
};

const emptyLine = (): RuleLine => ({
  id: Math.random().toString(36).slice(2, 9),
  medicine_ids: [],
  threshold: "",
  final: "",
  unit: "pack",
});

const PAGE_SIZE = 10;

const RULE_COLUMNS = [
  ["Medicine", "w-[45%] max-md:w-auto"],
  ["Band", "max-md:w-[30%]"],
  ["Stock", "hidden md:table-cell"],
  ["Actions", "w-[4.75rem] text-right"],
] as const;

const APPROVAL_COLUMNS = [
  ["Medicine", "w-[45%] max-md:w-auto"],
  ["Stock", "max-md:w-[30%]"],
  ["Price", "hidden md:table-cell"],
  ["Actions", "w-[4.75rem] text-right"],
] as const;

const dateText = (value?: string | null) => (value ? format(parseISO(value), "PP") : "—");

function Thumb({ medicine, large }: { medicine?: MedicineData; large?: boolean }) {
  const size = large ? "size-14" : "size-10";
  if (medicine?.image_url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={medicine.image_url} alt="" className={cn("rounded-xl bg-white object-cover", size)} />;
  }
  return (
    <span className={cn("tint-icon tint-emerald flex items-center justify-center rounded-xl", size)}>
      <Pill className="size-4" />
    </span>
  );
}

function categoryLabel(value?: string) {
  return DRUG_CATEGORIES.find((item) => item.value === value)?.name ?? "Uncategorized";
}

function getStockTone(medicine: MedicineData) {
  return stockStatus(medicine) === "ok" ? ("outline" as const) : ("destructive" as const);
}

function isExpired(medicine: MedicineData, today: string) {
  return Boolean(medicine.expiry_date && medicine.expiry_date.slice(0, 10) < today);
}

export function SalesRulesSection({
  medicines,
  quantityRules,
  approvalRequired,
  loading,
  onRefresh,
}: {
  medicines: MedicineData[];
  quantityRules: QuantitySaleRuleData[];
  approvalRequired: ApprovalRequiredMedicineData[];
  loading: boolean;
  onRefresh: () => void | Promise<void>;
}) {
  const [lines, setLines] = useState<RuleLine[]>(() => [emptyLine()]);
  const [openBands, setOpenBands] = useState(false);
  const [openApproval, setOpenApproval] = useState(false);
  const [addingRule, setAddingRule] = useState(false);
  const [addingApproval, setAddingApproval] = useState(false);
  const [ruleDetail, setRuleDetail] = useState<QuantitySaleRuleData | null>(null);
  const [approvalDetail, setApprovalDetail] = useState<ApprovalRequiredMedicineData | null>(null);
  const [rulePage, setRulePage] = useState(1);
  const [approvalPage, setApprovalPage] = useState(1);
  const [savingRules, setSavingRules] = useState(false);
  const [savingApproval, setSavingApproval] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const today = format(new Date(), "yyyy-MM-dd");

  const usedQuantityIds = useMemo(() => {
    const saved = new Set(quantityRules.map((r) => String(r.medicine_id)));
    const approval = new Set(approvalRequired.map((r) => String(r.medicine_id)));
    return { saved, approval };
  }, [quantityRules, approvalRequired]);

  const approvalMedicineIds = useMemo(
    () => new Set(approvalRequired.map((r) => String(r.medicine_id))),
    [approvalRequired],
  );

  const medicineOptionsForLine = (lineId: string) => {
    const selectedElsewhere = new Set(
      lines
        .filter((l) => l.id !== lineId)
        .flatMap((l) => l.medicine_ids),
    );
    return medicines
      .filter((m) => {
        const id = String(m.id);
        if (usedQuantityIds.saved.has(id)) return false;
        if (usedQuantityIds.approval.has(id)) return false;
        if (selectedElsewhere.has(id)) return false;
        return true;
      })
      .map((m) => ({
        value: String(m.id),
        label: m.name,
        hint: `Stock ${isSplittable(m) ? stockText(m) : m.quantity}`,
      }));
  };

  const catalogMedicines = useMemo(
    () =>
      medicines.filter((m) => {
        const id = String(m.id);
        return !usedQuantityIds.saved.has(id);
      }),
    [medicines, usedQuantityIds.saved],
  );

  const categoryOptions = useMemo<ComboboxOption[]>(() => {
    const counts = new Map<string, number>();
    for (const medicine of catalogMedicines) {
      const key = medicine.category ?? "other";
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return [
      {
        value: "all",
        label: "All categories",
        hint: "show everything",
        icon: <LayoutGrid className="h-4 w-4 text-white/50" />,
        count: catalogMedicines.length,
      },
      ...DRUG_CATEGORIES.map((item) => ({
        value: item.value,
        label: item.name,
        keywords: item.value,
        icon: <Pill className="h-4 w-4 text-white/50" />,
        count: counts.get(item.value) ?? 0,
      })),
    ];
  }, [catalogMedicines]);

  const filteredMedicines = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalogMedicines.filter((m) => {
      const categoryOk = selectedCategory === "all" || m.category === selectedCategory;
      if (!categoryOk) return false;
      if (!q) return true;
      return [m.name, m.supplier_name, m.batch_number, categoryLabel(m.category)]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(q));
    });
  }, [catalogMedicines, search, selectedCategory]);

  const medicineById = useMemo(() => new Map(medicines.map((m) => [String(m.id), m])), [medicines]);
  const lineMedicines = (line: RuleLine) =>
    line.medicine_ids.map((id) => medicineById.get(id)).filter((m): m is MedicineData => Boolean(m));
  // "Loose" only makes sense when every medicine on the line can be sold by the piece.
  const lineAllSplittable = (line: RuleLine) => {
    const list = lineMedicines(line);
    return list.length > 0 && list.every((m) => isSplittable(m));
  };

  const updateLine = (id: string, patch: Partial<RuleLine>) => {
    setLines((prev) => prev.map((line) => (line.id === id ? { ...line, ...patch } : line)));
  };

  const saveQuantityRules = async () => {
    const payload: { medicine_id: number; threshold: number; final?: number | null; unit?: "pack" | "loose" }[] = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line.medicine_ids.length) {
        toast.error(`Line #${i + 1}: Select at least one medicine`);
        return;
      }
      const threshold = Number(line.threshold);
      if (!threshold || threshold < 1) {
        toast.error(`Line #${i + 1}: Enter a valid threshold`);
        return;
      }
      let final: number | null = null;
      if (line.final.trim()) {
        final = Number(line.final);
        if (!final || final < threshold) {
          toast.error(`Line #${i + 1}: Final must be ≥ threshold`);
          return;
        }
      }
      for (const medicineId of line.medicine_ids) {
        payload.push({
          medicine_id: Number(medicineId),
          threshold,
          final,
          unit: line.unit === "loose" && lineAllSplittable(line) ? "loose" : "pack",
        });
      }
    }

    const ids = payload.map((item) => item.medicine_id);
    if (ids.length !== new Set(ids).size) {
      toast.error("A medicine was selected on more than one line");
      return;
    }

    const result = await createBulkQuantitySaleRules(payload, setSavingRules);
    if (result) {
      setLines([emptyLine()]);
      setAddingRule(false);
      setOpenBands(true);
      await onRefresh();
    }
  };

  const markNeedsApproval = async () => {
    if (!selectedIds.size) {
      toast.error("Select at least one medicine");
      return;
    }
    const ids = [...selectedIds].map(Number);
    const result = await createBulkApprovalRequired(ids, setSavingApproval);
    if (result) {
      setSelectedIds(new Set());
      setAddingApproval(false);
      setOpenApproval(true);
      await onRefresh();
    }
  };

  const toggleSelected = (id: string, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const ruleRows = paginateItems(quantityRules, rulePage, PAGE_SIZE);
  const approvalRows = paginateItems(approvalRequired, approvalPage, PAGE_SIZE);

  const bandText = (rule: QuantitySaleRuleData) =>
    rule.final == null ? `≥ ${rule.threshold}` : `${rule.threshold} – ${rule.final}`;
  const bandUnit = (rule: QuantitySaleRuleData) => {
    const med = medicineById.get(String(rule.medicine_id));
    return med ? plural(rule.unit === "loose" ? looseName(med) : packName(med), 2) : "";
  };
  const stockLabel = (medicine?: MedicineData) =>
    medicine ? (isSplittable(medicine) ? stockText(medicine) : String(medicine.quantity)) : "—";
  const medicineRows = (medicine?: MedicineData): [string, string, string?][] => [
    ["Category", medicine ? categoryLabel(medicine.category) : "—"],
    ["Stock", stockLabel(medicine), "text-cyan-300"],
    ["Selling price", medicine ? formatCurrency(medicine.price) : "—", "text-emerald-300"],
    ["Supplier", medicine?.supplier_name || "—"],
    ["Batch", medicine?.batch_number || "—"],
    ["Expiry", dateText(medicine?.expiry_date)],
  ];

  return (
    <div className="space-y-5">
      <section className={cn(workspacePanelClass)}>
        <WorkspaceModuleHeader
          kicker="Manager · Controls"
          title="Sales rules"
          description="Set quantity bands and mark items that always need your approval."
        />
      </section>

      <section className={cn(workspacePanelClass, "p-5 sm:p-6")}>
        <header
          className={cn("flex cursor-pointer flex-wrap items-center justify-between gap-3", openBands && "mb-4 border-b border-white/10 pb-4")}
          onClick={() => setOpenBands((v) => !v)}
        >
          <div className="flex min-w-0 items-start gap-3">
            <span className="tint-icon tint-violet flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl">
              <Layers className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h3 className="font-display text-xl font-bold text-white">
                Quantity bands <span className="text-base text-cyan-300">({quantityRules.length})</span>
              </h3>
              <p className="text-sm text-white/60">One threshold per medicine. A band with no final means “or more”.</p>
            </div>
          </div>
          <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
            <Button type="button" className={addButtonClass} onClick={() => setAddingRule(true)}>
              <Plus className="size-4" />
              Add rule
            </Button>
            <CollapseToggle open={openBands} label="quantity bands" onToggle={() => setOpenBands((v) => !v)} />
          </div>
        </header>

        {!openBands ? null : quantityRules.length ? (
          <div className="space-y-4">
          <div className={cn(workspaceInnerPanelClass, "overflow-hidden")}>
            <Table className="table-fixed">
              <TableHeader>
                <TableRow className="border-white/10 hover:bg-transparent">
                  {RULE_COLUMNS.map(([label, width]) => (
                    <TableHead key={label} className={cn(tableHeadClass, "truncate px-2.5 tracking-wider", width)}>
                      {label}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {ruleRows.items.map((rule) => {
                  const medicine = medicineById.get(String(rule.medicine_id));
                  const unit = bandUnit(rule);
                  return (
                    <TableRow key={rule.id} className="border-white/8">
                      <TableCell className="px-2.5 py-2.5">
                        <RecordHover
                          lead={<Thumb medicine={medicine} />}
                          title={rule.medicine_name}
                          subtitle={medicine ? categoryLabel(medicine.category) : "Medicine"}
                          tiles={[
                            ["Band", `${bandText(rule)} ${unit}`.trim(), "text-cyan-300"],
                            ["Stock", stockLabel(medicine), "text-sky-200"],
                            ["Price", medicine ? formatCurrency(medicine.price) : "—", "text-emerald-300"],
                            ["Added", dateText(rule.created_at), "text-white"],
                          ]}
                          onOpen={() => setRuleDetail(rule)}
                        />
                      </TableCell>
                      <TableCell className="px-2.5 py-2.5">
                        <p className="truncate font-display font-bold tabular-nums text-cyan-300">{bandText(rule)}</p>
                        <p className="truncate text-xs font-semibold capitalize text-sky-200">{unit}</p>
                      </TableCell>
                      <TableCell className="hidden px-2.5 py-2.5 md:table-cell">
                        <p className="truncate font-semibold text-white">{stockLabel(medicine)}</p>
                      </TableCell>
                      <TableCell className="px-1.5 py-2.5">
                        <div className="flex justify-end">
                          <ConfirmDeleteButton
                            title="Remove quantity rule?"
                            description={`Remove the band for ${rule.medicine_name}.`}
                            onConfirm={async () => {
                              const ok = await deleteQuantitySaleRule(rule.id);
                              if (ok) await onRefresh();
                            }}
                            iconOnly
                            ariaLabel={`Remove the band for ${rule.medicine_name}`}
                          />
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
            <TablePagination
              page={ruleRows.safePage}
              pageSize={PAGE_SIZE}
              totalCount={ruleRows.totalCount}
              onPageChange={setRulePage}
              itemLabel="rules"
            />
          </div>
        ) : (
          <EmptyState icon={Layers} tint="violet" title="No quantity rules yet" description="Use Add rule to set the first band." />
        )}
      </section>

      <section className={cn(workspacePanelClass, "p-5 sm:p-6")}>
        <header
          className={cn("flex cursor-pointer flex-wrap items-center justify-between gap-3", openApproval && "mb-4 border-b border-white/10 pb-4")}
          onClick={() => setOpenApproval((v) => !v)}
        >
          <div className="flex min-w-0 items-start gap-3">
            <span className="tint-icon tint-amber flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl">
              <ShieldAlert className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h3 className="font-display text-xl font-bold text-white">
                Needs approval <span className="text-base text-cyan-300">({approvalRequired.length})</span>
              </h3>
              <p className="text-sm text-white/60">These medicines are always held until you approve the sale.</p>
            </div>
          </div>
          <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
            <Button type="button" className={addButtonClass} onClick={() => setAddingApproval(true)}>
              <Plus className="size-4" />
              Add medicines
            </Button>
            <CollapseToggle open={openApproval} label="needs approval" onToggle={() => setOpenApproval((v) => !v)} />
          </div>
        </header>

        {!openApproval ? null : approvalRequired.length ? (
          <div className="space-y-4">
          <div className={cn(workspaceInnerPanelClass, "overflow-hidden")}>
            <Table className="table-fixed">
              <TableHeader>
                <TableRow className="border-white/10 hover:bg-transparent">
                  {APPROVAL_COLUMNS.map(([label, width]) => (
                    <TableHead key={label} className={cn(tableHeadClass, "truncate px-2.5 tracking-wider", width)}>
                      {label}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {approvalRows.items.map((item) => {
                  const medicine = medicineById.get(String(item.medicine_id));
                  return (
                    <TableRow key={item.id} className="border-white/8">
                      <TableCell className="px-2.5 py-2.5">
                        <RecordHover
                          lead={<Thumb medicine={medicine} />}
                          title={item.medicine_name}
                          subtitle={medicine ? categoryLabel(medicine.category) : "Medicine"}
                          tiles={[
                            ["Stock", stockLabel(medicine), "text-cyan-300"],
                            ["Price", formatCurrency(item.medicine_price), "text-emerald-300"],
                            ["Expiry", dateText(medicine?.expiry_date), "text-white"],
                            ["Marked", dateText(item.created_at), "text-amber-300"],
                          ]}
                          onOpen={() => setApprovalDetail(item)}
                        />
                      </TableCell>
                      <TableCell className="px-2.5 py-2.5">
                        <p className="truncate font-semibold text-cyan-300">{stockLabel(medicine)}</p>
                      </TableCell>
                      <TableCell className="hidden px-2.5 py-2.5 md:table-cell">
                        <p className="truncate font-display font-bold tabular-nums text-emerald-300">{formatCurrency(item.medicine_price)}</p>
                      </TableCell>
                      <TableCell className="px-1.5 py-2.5">
                        <div className="flex justify-end">
                          <ConfirmDeleteButton
                            title="Remove needs-approval?"
                            description={`Allow ${item.medicine_name} to sell without automatic hold.`}
                            onConfirm={async () => {
                              const ok = await deleteApprovalRequiredMedicine(item.id);
                              if (ok) await onRefresh();
                            }}
                            iconOnly
                            ariaLabel={`Remove needs-approval for ${item.medicine_name}`}
                          />
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
            <TablePagination
              page={approvalRows.safePage}
              pageSize={PAGE_SIZE}
              totalCount={approvalRows.totalCount}
              onPageChange={setApprovalPage}
              itemLabel="medicines"
            />
          </div>
        ) : (
          <EmptyState icon={ShieldAlert} tint="amber" title="Nothing needs approval" description="Use Add medicines to choose which ones to hold." />
        )}
      </section>

      <FormDialog
        open={addingRule}
        onOpenChange={setAddingRule}
        icon={Layers}
        tint="violet"
        title="Add quantity rule"
        description="Share one threshold across several medicines. Leave final empty for “or more”."
        footer={
          <>
            <p className="text-sm font-semibold text-sky-200">
              {lines.length} line{lines.length === 1 ? "" : "s"}
            </p>
            <div className="flex gap-2">
              <Button type="button" variant="outline" disabled={savingRules} onClick={() => setAddingRule(false)}>
                Close
              </Button>
              <Button type="button" disabled={savingRules || loading} onClick={() => void saveQuantityRules()}>
                {savingRules ? "Saving…" : "Save quantity rules"}
              </Button>
            </div>
          </>
        }
      >
        <div className="space-y-3">
          {lines.map((line, index) => (
            <div
              key={line.id}
              className={cn(
                "grid items-center gap-4 rounded-2xl border border-t-4 border-[rgb(var(--tint)/0.65)] bg-[var(--base-main)] p-4 sm:grid-cols-[minmax(0,1fr)_auto_7rem_7rem_auto]",
                ["tint-violet", "tint-cyan", "tint-pink", "tint-emerald", "tint-amber"][index % 5],
              )}
            >
              <div>
                <p className="mb-1.5 flex h-7 items-center gap-2 text-[0.65rem] font-bold uppercase tracking-[0.14em] text-cyan-200">
                  <LineNumber index={index} />
                  Medicines
                </p>
                <MultiCombobox
                  modal
                  values={line.medicine_ids}
                  onChange={(values) => {
                    const everySplittable =
                      values.length > 0 && values.every((id) => (medicineById.get(id) ? isSplittable(medicineById.get(id)!) : false));
                    updateLine(line.id, { medicine_ids: values, unit: everySplittable ? line.unit : "pack" });
                  }}
                  options={medicineOptionsForLine(line.id)}
                  placeholder="Select one or more medicines…"
                  searchPlaceholder="Search medicines…"
                />
              </div>
              <div>
                <p className="mb-1.5 flex h-7 items-center text-[0.65rem] font-bold uppercase tracking-[0.14em] text-cyan-200">
                  Counts in
                </p>
                {(() => {
                  const list = lineMedicines(line);
                  const canLoose = lineAllSplittable(line);
                  const packWord = list.length ? plural(packName(list[0]), 2) : "packs";
                  const looseWord = canLoose ? plural(list.every((m) => looseName(m) === looseName(list[0])) ? looseName(list[0]) : "piece", 2) : "loose";
                  return (
                    <div
                      role="radiogroup"
                      aria-label="Count the band in"
                      className="inline-flex h-11 items-center rounded-xl border border-white/14 bg-[var(--base-main)] p-0.5"
                    >
                      {([
                        ["pack", packWord],
                        ["loose", looseWord],
                      ] as const).map(([unit, word]) => {
                        const active = (line.unit === "loose" && canLoose ? "loose" : "pack") === unit;
                        const off = unit === "loose" && !canLoose;
                        return (
                          <button
                            key={unit}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            disabled={off}
                            title={off ? "Only medicines set up for loose selling can be counted by the piece" : undefined}
                            onClick={() => updateLine(line.id, { unit })}
                            className={cn(
                              "h-full rounded-[0.65rem] px-3 text-xs font-bold capitalize transition",
                              active
                                ? "bg-[linear-gradient(135deg,rgba(16,200,150,0.6),rgba(56,189,248,0.45))] text-white"
                                : "text-white/55 hover:text-white/85",
                              off && "cursor-not-allowed opacity-40 hover:text-white/55",
                            )}
                          >
                            {word}
                          </button>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>
              <div>
                <p className="mb-1.5 flex h-7 items-center text-[0.65rem] font-bold uppercase tracking-[0.14em] text-cyan-200">
                  Threshold
                </p>
                <Input
                  type="number"
                  min={1}
                  value={line.threshold}
                  onChange={(e) => updateLine(line.id, { threshold: e.target.value })}
                  className="h-11 border-white/14 bg-[var(--base-main)] text-white"
                />
              </div>
              <div>
                <p className="mb-1.5 flex h-7 items-center text-[0.65rem] font-bold uppercase tracking-[0.14em] text-cyan-200">
                  Final (opt.)
                </p>
                <Input
                  type="number"
                  min={Number(line.threshold) || 1}
                  value={line.final}
                  onChange={(e) => updateLine(line.id, { final: e.target.value })}
                  className="h-11 border-white/14 bg-[var(--base-main)] text-white"
                  placeholder="≥ thr"
                />
              </div>
              <div className="flex h-11 items-center self-start pt-0 mt-[2.125rem]">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="text-white/60 hover:text-rose-300"
                  disabled={lines.length === 1}
                  onClick={() =>
                    setLines((prev) => (prev.length > 1 ? prev.filter((l) => l.id !== line.id) : prev))
                  }
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
        <AddLineBar label="Add another line" onClick={() => setLines((prev) => [...prev, emptyLine()])} />
      </FormDialog>

      <FormDialog
        open={addingApproval}
        onOpenChange={setAddingApproval}
        icon={ShieldAlert}
        tint="amber"
        title="Add medicines that need approval"
        description="Pick the medicines, then mark them for approval."
        className="sm:max-w-6xl"
        footer={
          <>
            <p className="text-sm font-semibold text-sky-200">{selectedIds.size} selected</p>
            <div className="flex gap-2">
              <Button type="button" variant="outline" disabled={savingApproval} onClick={() => setAddingApproval(false)}>
                Close
              </Button>
              <Button
                type="button"
                className="bg-none bg-amber-400 font-bold text-[var(--base-panel)] hover:bg-amber-300"
                disabled={!selectedIds.size || savingApproval || loading}
                onClick={() => void markNeedsApproval()}
              >
                {savingApproval ? "Saving…" : `Needs Approval (${selectedIds.size})`}
              </Button>
            </div>
          </>
        }
      >
        <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-white/8 bg-white/2.5 p-3 sm:flex-row sm:items-center sm:p-3.5">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-apex-orange-light/70" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by medicine, supplier, or batch…"
              className="h-11 rounded-xl border-white/10 bg-[var(--base-panel)]/65 pl-9 text-white placeholder:text-white/45 focus-visible:border-apex-orange/45 focus-visible:ring-apex-orange/20"
            />
          </div>
          <div className="sm:w-72">
            <Combobox
              modal
              value={selectedCategory}
              onChange={setSelectedCategory}
              options={categoryOptions}
              placeholder="Filter by category…"
              searchPlaceholder="Search category…"
              emptyText="No category found."
            />
          </div>
        </div>

        {filteredMedicines.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-white/12 bg-white/3 py-16 text-center">
            <Package className="mb-3 h-10 w-10 text-white/25" />
            <p className="font-medium text-white/85">No medicines match</p>
            <p className="mt-1 max-w-sm text-sm leading-relaxed text-sky-200">
              {catalogMedicines.length === 0
                ? "All catalog medicines already have a quantity band, or inventory is empty."
                : "Try another category or clear your search."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredMedicines.map((medicine) => {
              const id = String(medicine.id);
              const already = approvalMedicineIds.has(id);
              const isSelected = already || selectedIds.has(id);
              const quantity = Number(medicine.quantity);
              const expired = isExpired(medicine, today);
              const expiryDate = medicine.expiry_date?.slice(0, 10);
              const expiresSoon =
                !expired &&
                expiryDate != null &&
                (parseISO(expiryDate).getTime() - parseISO(today).getTime()) / 86_400_000 <= 30;

              return (
                <Card
                  key={id}
                  className={cn(
                    "flex flex-col overflow-hidden rounded-2xl border-white/10 bg-[linear-gradient(145deg,rgba(255,255,255,0.045),rgb(var(--base-panel-rgb)/0.42))] transition-colors hover:border-apex-orange/30 hover:bg-white/6",
                    isSelected &&
                      "border-apex-orange/40 bg-[linear-gradient(145deg,rgba(16,200,150,0.075),rgb(var(--base-panel-rgb)/0.48))] ring-1 ring-apex-orange/20",
                    already && "opacity-80",
                    expired && "border-red-400/20 opacity-75",
                  )}
                >
                  <CardContent className="flex-1 space-y-2.5 p-3">
                    <div className="group/medicine-image relative h-24 overflow-hidden rounded-xl border border-white/10 bg-[radial-gradient(ellipse_at_50%_35%,rgba(16,200,150,0.16),transparent_55%),linear-gradient(145deg,rgba(255,255,255,0.06),rgb(var(--base-panel-rgb)/0.82))]">
                      {medicine.image_url ? (
                        <Image
                          src={medicine.image_url}
                          alt={`${medicine.name} medicine`}
                          fill
                          sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 25vw"
                          className="object-cover transition-transform duration-500 group-hover/medicine-image:scale-105"
                        />
                      ) : (
                        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-apex-orange-light/70">
                          <span className="flex size-10 items-center justify-center rounded-xl border border-apex-orange/20 bg-[var(--base-panel)]/65">
                            <Package className="size-5" />
                          </span>
                          <span className="text-[0.55rem] font-bold uppercase tracking-[0.18em] text-white/40">
                            Medicine
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <p className="truncate font-semibold text-white/90">{medicine.name}</p>
                        <span className="inline-flex items-center gap-1 text-xs text-sky-200">
                          <Pill className="h-3.5 w-3.5" />
                          {categoryLabel(medicine.category)}
                        </span>
                      </div>
                      <Badge variant={getStockTone(medicine)} className="shrink-0">
                        {quantity} left
                      </Badge>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {expired ? (
                        <Badge variant="destructive" className="gap-1 text-[10px]">
                          <TriangleAlert className="size-3" />
                          Expired
                        </Badge>
                      ) : expiryDate ? (
                        <Badge
                          variant="outline"
                          className={cn(
                            "border-white/10 bg-white/[0.035] text-[10px] text-sky-200",
                            expiresSoon && "border-amber-300/25 bg-amber-400/10 text-amber-200",
                          )}
                        >
                          {expiresSoon ? "Expires soon" : "Expires"} ·{" "}
                          {format(parseISO(expiryDate), "MMM d, yyyy")}
                        </Badge>
                      ) : (
                        <Badge
                          variant="outline"
                          className="border-white/10 bg-white/[0.035] text-[10px] text-sky-200"
                        >
                          No expiry date
                        </Badge>
                      )}
                      {already ? (
                        <Badge className="border-amber-400/30 bg-amber-400/10 text-[10px] text-amber-200">
                          Marked
                        </Badge>
                      ) : null}
                    </div>

                    <div className="pt-1">
                      <span className="font-display text-lg font-semibold text-apex-orange-light">
                        {formatCurrency(medicine.price)}
                      </span>
                    </div>
                  </CardContent>

                  <CardFooter className="items-center justify-between gap-2 border-t border-white/8 bg-[var(--base-panel)]/35 p-3">
                    <label
                      className={cn(
                        "flex items-center gap-2 text-xs font-medium",
                        already ? "cursor-not-allowed text-white/35" : "cursor-pointer text-white/70",
                      )}
                    >
                      <Checkbox
                        checked={isSelected}
                        disabled={already}
                        onCheckedChange={(checked) => toggleSelected(id, checked === true)}
                      />
                      Select
                    </label>
                    {!already ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        className="gap-1.5 border-amber-400/20 bg-amber-400/10 text-amber-100 hover:bg-amber-400/15"
                        onClick={() => toggleSelected(id, !selectedIds.has(id))}
                      >
                        {selectedIds.has(id) ? "Selected" : "Needs approval"}
                      </Button>
                    ) : (
                      <span className="text-xs text-amber-200/80">Already marked</span>
                    )}
                  </CardFooter>
                </Card>
              );
            })}
          </div>
        )}
      </FormDialog>

      <RecordSheet
        record={ruleDetail}
        onClose={() => setRuleDetail(null)}
        view={(rule) => {
          const medicine = medicineById.get(String(rule.medicine_id));
          return {
            lead: <Thumb medicine={medicine} large />,
            title: rule.medicine_name,
            subtitle: "Quantity band",
            body: (
              <>
                <Headline label="Band" value={`${bandText(rule)} ${bandUnit(rule)}`} color="text-cyan-300" border="border-cyan-400/60" />
                <DetailBlock title="Medicine" icon={Pill} tone="bg-emerald-600" rows={medicineRows(medicine)} />
                <DetailBlock
                  title="Rule"
                  icon={Layers}
                  tone="bg-violet-600"
                  rows={[
                    ["Added on", dateText(rule.created_at)],
                    ["Last updated", dateText(rule.updated_at)],
                  ]}
                />
              </>
            ),
          };
        }}
      />
      <RecordSheet
        record={approvalDetail}
        onClose={() => setApprovalDetail(null)}
        view={(item) => {
          const medicine = medicineById.get(String(item.medicine_id));
          return {
            lead: <Thumb medicine={medicine} large />,
            title: item.medicine_name,
            subtitle: "Needs your approval before every sale",
            body: (
              <>
                <Headline label="Selling price" value={formatCurrency(item.medicine_price)} color="text-emerald-300" border="border-amber-400/60" />
                <DetailBlock title="Medicine" icon={Pill} tone="bg-emerald-600" rows={medicineRows(medicine)} />
                <DetailBlock
                  title="Approval rule"
                  icon={ShieldAlert}
                  tone="bg-amber-600"
                  rows={[
                    ["Marked on", dateText(item.created_at)],
                    ["Last updated", dateText(item.updated_at)],
                  ]}
                />
              </>
            ),
          };
        }}
      />
    </div>
  );
}

function CollapseToggle({ open, label, onToggle }: { open: boolean; label: string; onToggle: () => void }) {
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-label={`${open ? "Collapse" : "Expand"} ${label}`}
      title={open ? "Collapse" : "Expand"}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-white/14 bg-white/5 text-white/70 transition hover:bg-white/10 hover:text-white"
    >
      <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} />
    </button>
  );
}
