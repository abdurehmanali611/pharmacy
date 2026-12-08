"use client";

import { useMemo, useState } from "react";
import { differenceInCalendarDays, format, parseISO } from "date-fns";
import { BadgeCheck, Banknote, HandCoins, History, Hourglass, PackageCheck, Pencil, Pill, Trash2, Wallet } from "lucide-react";
import { toast } from "sonner";

import { AddLineBar, EmptyState, FieldLabel, LineNumber, SectionTitle, tableHeadClass } from "@/components/manager/kit";
import { ConfirmDeleteButton } from "@/components/manager/ConfirmDeleteButton";
import { ExportMenu } from "@/components/manager/ExportMenu";
import { categoryName, DetailBlock, MedicineCell, MedicineSheet } from "@/components/manager/report/CreditMedicine";
import { Headline, RecordHover, RecordSheet } from "@/components/manager/report/RecordDetail";
import { paginateItems, TablePagination } from "@/components/manager/TablePagination";
import { WorkspacePanel, WorkspaceSectionHeader } from "@/components/manager/workspace";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { MultiCombobox } from "@/components/ui/combobox";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { deleteCreditPayment, payMedicineCredit, updateCreditPayment, type CreditPaymentData, type MedicineData } from "@/lib/actions";
import { formatCurrency } from "@/lib/format";
import { creditDue, paidAmount, toNumber, totalCost } from "@/lib/inventory";
import { cn } from "@/lib/utils";

type PayLine = {
  id: string;
  medicineIds: string[];
  fullyPaid: boolean;
  amount: string;
};

const newLine = (): PayLine => ({ id: crypto.randomUUID(), medicineIds: [], fullyPaid: false, amount: "" });
const money = (n: number) => Math.round(n * 100) / 100;
const PAGE_SIZE = 10;

const PAYMENT_COLUMNS = [
  ["Medicine & date", "w-[40%] max-md:w-auto"],
  ["Supplier", "hidden md:table-cell"],
  ["Paid & status", "text-right max-sm:w-[36%]"],
  ["Actions", "w-[5.5rem] text-right"],
] as const;

const paymentLead = (
  <span className="tint-icon tint-violet flex size-9 items-center justify-center rounded-xl">
    <Banknote className="size-4" />
  </span>
);

// Supplier, progress and date drop out as the screen narrows; the detail sheet keeps them.
const CREDIT_COLUMNS = [
  ["Medicine", "w-[34%] max-md:w-auto"],
  ["Supplier", "hidden md:table-cell"],
  ["Owed", "text-right max-sm:w-[40%]"],
  ["Paid", "hidden sm:table-cell"],
  ["Since", "hidden xl:table-cell w-[13%]"],
] as const;

// The name gets its own line; when space runs short the category gives way before the supplier.
function CreditOption({ m }: { m: MedicineData }) {
  return (
    <span className="block min-w-0">
      <span className="flex items-start justify-between gap-3">
        <span className="min-w-0 break-words font-bold text-white">{m.name}</span>
        <span className="shrink-0 text-xs font-bold tabular-nums text-rose-300">{formatCurrency(creditDue(m))}</span>
      </span>
      <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs">
        <span className="min-w-0 shrink truncate font-semibold text-cyan-300" title={m.supplier_name}>
          {m.supplier_name || "No supplier"}
        </span>
        <span className="min-w-0 shrink-[1000] truncate text-amber-300" title={categoryName(m.category)}>
          · {categoryName(m.category)}
        </span>
        {m.batch_number ? <span className="ml-auto shrink-[100000] truncate text-sky-200">{m.batch_number}</span> : null}
      </span>
    </span>
  );
}

/** One chosen item on the closed combobox button. */
function CreditChoice({ m }: { m: MedicineData }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <span className="min-w-0 shrink truncate font-bold text-white">{m.name}</span>
      <span className="min-w-0 shrink-[1000] truncate text-xs font-semibold text-cyan-300">{m.supplier_name || "No supplier"}</span>
      <span className="min-w-0 shrink-[100000] truncate text-xs text-amber-300">· {categoryName(m.category)}</span>
    </span>
  );
}

export function CreditManagementSection({
  medicines,
  payments,
  onRefresh,
}: {
  medicines: MedicineData[];
  payments: CreditPaymentData[];
  onRefresh: () => void | Promise<void>;
}) {
  const [lines, setLines] = useState<PayLine[]>(() => [newLine()]);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<CreditPaymentData | null>(null);
  const [editAmount, setEditAmount] = useState("");
  const [editFull, setEditFull] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [payDetail, setPayDetail] = useState<CreditPaymentData | null>(null);
  const [payPage, setPayPage] = useState(1);
  const [creditPage, setCreditPage] = useState(1);
  // safePage steps back on its own when the last row of a page is deleted.
  const pagedPayments = paginateItems(payments, payPage, PAGE_SIZE);
  const [detail, setDetail] = useState<{ m: MedicineData; priority: number; age: number } | null>(null);

  const medicineById = useMemo(() => new Map(medicines.map((m) => [String(m.id), m])), [medicines]);
  // The most this payment can be: what is still owed plus what this payment already covers.
  const editCeiling = editing
    ? money(creditDue(medicineById.get(String(editing.medicine_id)) ?? ({} as MedicineData)) + toNumber(editing.amount))
    : 0;

  const openEdit = (payment: CreditPaymentData) => {
    setEditing(payment);
    setEditAmount(String(toNumber(payment.amount)));
    setEditFull(false);
  };

  const saveEdit = async () => {
    if (!editing) return;
    const amount = editFull ? editCeiling : money(toNumber(editAmount));
    if (!(amount > 0)) return toast.error("Enter an amount greater than 0");
    if (amount > editCeiling + 0.001) return toast.error(`The most this payment can be is ${formatCurrency(editCeiling)}`);
    const result = await updateCreditPayment(editing.id, amount, setSavingEdit);
    if (result) {
      setEditing(null);
      await onRefresh();
    }
  };

  const removePayment = async (payment: CreditPaymentData) => {
    if (await deleteCreditPayment(payment.id)) await onRefresh();
  };

  // Oldest credit first, so the next thing to pay is always on top.
  const creditItems = useMemo(
    () =>
      medicines
        .filter((m) => creditDue(m) > 0.01)
        .sort((a, b) => (a.created_at ?? "").localeCompare(b.created_at ?? "")),
    [medicines],
  );
  const byId = useMemo(() => new Map(creditItems.map((m) => [String(m.id), m])), [creditItems]);

  const pagedCredit = paginateItems(creditItems, creditPage, PAGE_SIZE);

  const totalDue = creditItems.reduce((s, m) => s + creditDue(m), 0);
  const partial = creditItems.filter((m) => paidAmount(m) > 0.01).length;
  const totalPaidOnCredit = creditItems.reduce((s, m) => s + paidAmount(m), 0);

  const update = (id: string, patch: Partial<PayLine>) =>
    setLines((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));

  const itemsOf = (line: PayLine) =>
    line.medicineIds
      .map((id) => byId.get(id))
      .filter((m): m is MedicineData => Boolean(m))
      .sort((x, y) => (x.created_at ?? "").localeCompare(y.created_at ?? ""));

  // Everything still owed on the items picked for this line.
  const dueOf = (line: PayLine) => money(itemsOf(line).reduce((sum, m) => sum + creditDue(m), 0));
  // Fully paid locks the amount to whatever is still owed.
  const amountOf = (line: PayLine) => (line.fullyPaid ? dueOf(line) : money(toNumber(line.amount)));

  // One amount for several items is shared out oldest credit first, each capped at what it owes.
  const allocate = (line: PayLine) => {
    let left = amountOf(line);
    const out: { medicine_id: string; amount: number }[] = [];
    for (const m of itemsOf(line)) {
      if (left <= 0.004) break;
      const take = money(Math.min(left, creditDue(m)));
      if (take > 0) out.push({ medicine_id: String(m.id), amount: take });
      left = money(left - take);
    }
    return out;
  };

  const optionsFor = (line: PayLine) =>
    creditItems
      .filter((m) => line.medicineIds.includes(String(m.id)) || !lines.some((l) => l.medicineIds.includes(String(m.id))))
      .map((m) => ({
        value: String(m.id),
        label: m.name,
        keywords: `${m.supplier_name ?? ""} ${categoryName(m.category)} ${m.batch_number ?? ""}`,
        content: <CreditOption m={m} />,
        selectedContent: <CreditChoice m={m} />,
      }));

  const lineProblem = (line: PayLine): string | null => {
    if (!line.medicineIds.length) return null;
    const due = dueOf(line);
    const amount = amountOf(line);
    if (!line.fullyPaid && line.amount !== "" && amount > due + 0.001) return `Cannot be more than ${formatCurrency(due)}`;
    return null;
  };

  const submit = async () => {
    for (const [i, line] of lines.entries()) {
      const prefix = `Line ${i + 1}`;
      if (!line.medicineIds.length) return toast.error(`${prefix}: choose at least one credit item`);
      const amount = amountOf(line);
      if (!(amount > 0)) return toast.error(`${prefix}: enter an amount greater than 0`);
      if (amount > dueOf(line) + 0.001) return toast.error(`${prefix}: amount is more than the remaining credit`);
    }
    const result = await payMedicineCredit(lines.flatMap(allocate), setSaving);
    if (result) {
      setLines([newLine()]);
      await onRefresh();
    }
  };

  const payTotal = lines.reduce((s, l) => s + (l.medicineIds.length ? amountOf(l) : 0), 0);

  return (
    <div className="space-y-5">
      <WorkspacePanel>
        <WorkspaceSectionHeader
          title="Credit management"
          description="Pay supplier credit in full or in part. Everything updates instantly."
          action={
            <ExportMenu
              build={() => {
                const day = (value?: string | null) => String(value ?? "").slice(0, 10);
                return {
                  fileName: "credit-statement",
                  title: "Supplier credit statement",
                  subtitle: "Credit still owed, and the payments made against it",
                  summary: [
                    ["Total credit owed", totalDue],
                    ["Items on credit", creditItems.length],
                    ["Partly paid items", partial],
                    ["Paid so far on credit items", totalPaidOnCredit],
                  ],
                  sections: [
                    {
                      name: "Credit items",
                      heading: "Items on credit (oldest first)",
                      columns: [
                        { header: "Medicine" },
                        { header: "Supplier" },
                        { header: "Batch" },
                        { header: "Since" },
                        { header: "Total cost", kind: "money" },
                        { header: "Paid", kind: "money" },
                        { header: "Owed", kind: "money" },
                      ],
                      rows: creditItems.map((m) => [m.name, m.supplier_name ?? "", m.batch_number ?? "", day(m.created_at), totalCost(m), paidAmount(m), creditDue(m)]),
                      totals: ["Total", "", "", "", "", totalPaidOnCredit, totalDue],
                    },
                    {
                      name: "Payment history",
                      heading: "Payment history",
                      columns: [
                        { header: "Date" },
                        { header: "Medicine" },
                        { header: "Supplier" },
                        { header: "Recorded by" },
                        { header: "Amount paid", kind: "money" },
                        { header: "Status now" },
                      ],
                      rows: payments.map((pay) => [
                        day(pay.created_at),
                        pay.medicine_name,
                        pay.supplier_name ?? "",
                        pay.recorded_by ?? "",
                        toNumber(pay.amount),
                        toNumber(pay.credit_amount) > 0.01 ? `Owes ${money(toNumber(pay.credit_amount)).toFixed(2)}` : "Fully paid",
                      ]),
                      totals: ["Total", "", "", "", payments.reduce((sum, pay) => sum + toNumber(pay.amount), 0), ""],
                    },
                  ],
                };
              }}
            />
          }
        />
        <div className="grid gap-3 p-4 sm:grid-cols-2 sm:p-6 lg:grid-cols-4">
          {[
            { label: "Total credit owed", value: formatCurrency(totalDue), hint: `${creditItems.length} credit item${creditItems.length === 1 ? "" : "s"}`, icon: HandCoins, tint: "tint-rose" },
            { label: "Partly paid", value: String(partial), hint: "Items with a payment already made", icon: Hourglass, tint: "tint-amber" },
            { label: "Paid so far", value: formatCurrency(totalPaidOnCredit), hint: "On items still on credit", icon: Banknote, tint: "tint-emerald" },
            { label: "This payment", value: formatCurrency(payTotal), hint: `${lines.reduce((n, l) => n + l.medicineIds.length, 0)} item${lines.reduce((n, l) => n + l.medicineIds.length, 0) === 1 ? "" : "s"} selected`, icon: Wallet, tint: "tint-violet" },
          ].map((k) => (
            <div key={k.label} className={cn("workspace-inner-surface solid-tile flex items-center gap-3 p-4", k.tint)}>
              <span className="tint-icon flex size-11 shrink-0 items-center justify-center rounded-xl">
                <k.icon className="size-5" />
              </span>
              <div className="min-w-0">
                <p className="tint-text text-[0.62rem] font-bold uppercase tracking-[0.14em]">{k.label}</p>
                <p className="truncate font-display text-xl font-bold tabular-nums text-white">{k.value}</p>
                <p className="truncate text-xs text-white/60">{k.hint}</p>
              </div>
            </div>
          ))}
        </div>
      </WorkspacePanel>

      <WorkspacePanel className="space-y-5 p-5 sm:p-6">
        <SectionTitle
          icon={BadgeCheck}
          tint="emerald"
          title="Record a payment"
          subtitle="Choose the credit items and how much to pay"
        />

        {creditItems.length === 0 ? (
          <EmptyState icon={PackageCheck} tint="emerald" title="No credit to pay" description="Every line is fully paid. New credit items will appear here." />
        ) : (
          <>
            <div className="space-y-3">
              {lines.map((line, index) => {
                const picked = itemsOf(line);
                const m = picked.length ? picked : null;
                const due = dueOf(line);
                const amount = amountOf(line);
                const problem = lineProblem(line);
                const remaining = m ? Math.max(0, money(due - amount)) : null;
                return (
                  <div key={line.id} className="workspace-inner-surface grid items-center gap-4 p-4 lg:grid-cols-[2.5rem_minmax(0,2.4fr)_auto_minmax(0,1fr)_2.5rem]">
                    <LineNumber index={index} />

                    <div className="min-w-0">
                      <FieldLabel icon={Pill} tone="violet">Credit item</FieldLabel>
                      <MultiCombobox
                        values={line.medicineIds}
                        onChange={(values) => update(line.id, { medicineIds: values, fullyPaid: false, amount: "" })}
                        options={optionsFor(line)}
                        placeholder="Select one or more credit items…"
                        searchPlaceholder="Search name, supplier or category…"
                        contentClassName="min-w-[min(30rem,calc(100vw-2rem))]"
                      />
                      {picked.length > 1 ? (
                        <ul className="mt-2 max-h-48 divide-y divide-[var(--base-divider)] overflow-y-auto rounded-xl border border-[var(--base-border)] bg-[var(--base-deep)] px-3">
                          {picked.map((item) => (
                            <li key={item.id} className="py-2">
                              <CreditOption m={item} />
                            </li>
                          ))}
                        </ul>
                      ) : null}
                      {m ? (
                        <p className="mt-1.5 text-xs text-white/60">
                          {m.length === 1
                            ? `Total ${formatCurrency(totalCost(m[0]))} · paid ${formatCurrency(paidAmount(m[0]))} · `
                            : `${m.length} items · `}
                          <span className="font-bold text-rose-200">owes {formatCurrency(due)}</span>
                        </p>
                      ) : null}
                    </div>

                    <div>
                      <FieldLabel icon={BadgeCheck} tone="emerald">Fully paid</FieldLabel>
                      <label className="flex h-11 items-center gap-2.5">
                        <Switch
                          checked={line.fullyPaid}
                          disabled={!m}
                          onCheckedChange={(checked) =>
                            update(line.id, { fullyPaid: checked, amount: checked ? due.toFixed(2) : "" })
                          }
                        />
                        <span className={cn("text-xs font-bold", line.fullyPaid ? "text-emerald-200" : "text-white/55")}>
                          {line.fullyPaid ? "On" : "Off"}
                        </span>
                      </label>
                    </div>

                    <div>
                      <FieldLabel icon={Banknote} tone="pink">Amount paid</FieldLabel>
                      <Input
                        type="number"
                        inputMode="decimal"
                        min={0}
                        max={due || undefined}
                        step="0.01"
                        value={line.fullyPaid ? due.toFixed(2) : line.amount}
                        readOnly={line.fullyPaid}
                        disabled={!m}
                        onChange={(e) => update(line.id, { amount: e.target.value })}
                        placeholder={m ? `Up to ${due.toFixed(2)}` : "Choose items first"}
                        className={cn("h-11", line.fullyPaid && "cursor-not-allowed opacity-80", problem && "border-rose-400/70")}
                      />
                      {problem ? (
                        <p className="mt-1 text-xs font-bold text-rose-300">{problem}</p>
                      ) : m && amount > 0 ? (
                        <p className="mt-1 text-xs text-white/60">
                          {remaining && remaining > 0.01 ? `Still owed after: ${formatCurrency(remaining)}` : <span className="font-bold text-emerald-200">Will be fully paid</span>}
                          {m && m.length > 1 ? " · shared across the items, oldest first" : ""}
                        </p>
                      ) : null}
                    </div>

                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-10 text-white/60 hover:text-rose-200"
                      disabled={lines.length === 1}
                      onClick={() => setLines((prev) => prev.filter((l) => l.id !== line.id))}
                      aria-label="Remove line"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                );
              })}
            </div>

            <AddLineBar label="Add another credit item" onClick={() => setLines((prev) => [...prev, newLine()])} />

            <div className="flex flex-wrap items-center gap-3 border-t border-white/10 pt-5">
              <p className="min-w-0 flex-1 basis-64 text-sm text-white/60">
                Turning <span className="font-bold text-white/80">Fully paid</span> on fills the amount with what is still owed. Otherwise enter any amount up to the remaining credit.
              </p>
              <Button type="button" size="lg" className="ml-auto min-w-48" disabled={saving} onClick={() => void submit()}>
                <BadgeCheck className="mr-1.5 size-4" />
                {saving ? "Saving…" : "Mark as Paid"}
              </Button>
            </div>
          </>
        )}
      </WorkspacePanel>

      <WorkspacePanel className="space-y-4 p-5 sm:p-6">
        <SectionTitle icon={HandCoins} tint="pink" title="Items on credit" subtitle="Oldest first — what is still owed to suppliers" />
        {creditItems.length ? (
          <div className="space-y-4">
            <div className="overflow-hidden rounded-2xl border border-white/10">
              <Table className="table-fixed">
                <TableHeader>
                  <TableRow className="border-white/10 hover:bg-transparent">
                    {CREDIT_COLUMNS.map(([label, width]) => (
                      <TableHead key={label} className={cn(tableHeadClass, "truncate px-2.5 tracking-wider", width)}>
                        {label}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pagedCredit.items.map((m, index) => {
                    const total = totalCost(m);
                    const pct = total > 0 ? Math.min(100, (paidAmount(m) / total) * 100) : 0;
                    const open = () =>
                      setDetail({
                        m,
                        priority: (pagedCredit.safePage - 1) * PAGE_SIZE + index + 1,
                        age: m.created_at ? Math.max(0, differenceInCalendarDays(new Date(), parseISO(m.created_at))) : 0,
                      });
                    return (
                      <TableRow key={m.id} className="border-white/8">
                        <TableCell className="px-2.5 py-2.5">
                          <MedicineCell m={m} onOpen={open} />
                        </TableCell>
                        <TableCell className="hidden px-2.5 py-2.5 md:table-cell">
                          <p className="truncate font-semibold text-cyan-300" title={m.supplier_name}>
                            {m.supplier_name || "No supplier"}
                          </p>
                        </TableCell>
                        <TableCell className="px-2.5 py-2.5 text-right">
                          <p className="truncate font-display font-bold tabular-nums text-rose-300">{formatCurrency(creditDue(m))}</p>
                          <p className="truncate text-xs tabular-nums text-sky-200">of {formatCurrency(total)}</p>
                        </TableCell>
                        <TableCell className="hidden px-2.5 py-2.5 sm:table-cell">
                          <div className="h-2 overflow-hidden rounded-full bg-[var(--base-deep)]">
                            <div className="h-full rounded-full bg-emerald-400" style={{ width: `${pct}%` }} />
                          </div>
                          <p className="mt-1 truncate text-xs font-semibold tabular-nums text-emerald-300" title={formatCurrency(paidAmount(m))}>
                            {pct.toFixed(0)}% · {formatCurrency(paidAmount(m))}
                          </p>
                        </TableCell>
                        <TableCell className="hidden px-2.5 py-2.5 xl:table-cell">
                          <p className="truncate text-xs font-semibold text-white">
                            {m.created_at ? format(parseISO(m.created_at), "PP") : "—"}
                          </p>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
            <TablePagination
              page={pagedCredit.safePage}
              pageSize={PAGE_SIZE}
              totalCount={pagedCredit.totalCount}
              onPageChange={setCreditPage}
              itemLabel="credit items"
            />
          </div>
        ) : (
          <EmptyState icon={PackageCheck} tint="emerald" title="All paid up" description="Nothing is owed to suppliers right now." />
        )}
      </WorkspacePanel>
      <WorkspacePanel className="space-y-4 p-5 sm:p-6">
        <SectionTitle
          icon={History}
          tint="violet"
          title="Payment history"
          subtitle="Edit a payment and totals follow; delete it to restore the credit"
        />
        {payments.length ? (
          <div className="space-y-4">
            <div className="overflow-hidden rounded-2xl border border-white/10">
              <Table className="table-fixed">
                <TableHeader>
                  <TableRow className="border-white/10 hover:bg-transparent">
                    {PAYMENT_COLUMNS.map(([label, width]) => (
                      <TableHead key={label} className={cn(tableHeadClass, "truncate px-2.5 tracking-wider", width)}>
                        {label}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pagedPayments.items.map((pay) => {
                    const owed = toNumber(pay.credit_amount);
                    const status = owed > 0.01 ? `Owes ${formatCurrency(owed)}` : "Fully paid";
                    const statusColor = owed > 0.01 ? "text-rose-300" : "text-emerald-300";
                    return (
                      <TableRow key={pay.id} className="border-white/8">
                        <TableCell className="px-2.5 py-2.5">
                          <RecordHover
                            lead={paymentLead}
                            title={pay.medicine_name}
                            subtitle={pay.supplier_name || "No supplier"}
                            tiles={[
                              ["Paid", formatCurrency(toNumber(pay.amount)), "text-emerald-300"],
                              ["Status now", status, statusColor],
                              ["Date", format(parseISO(pay.created_at), "PP"), "text-white"],
                              ["Recorded by", pay.recorded_by || "—", "text-cyan-300"],
                            ]}
                            onOpen={() => setPayDetail(pay)}
                          />
                          <p className="mt-1 truncate text-xs text-sky-200 sm:pl-[2.875rem]">
                            {format(parseISO(pay.created_at), "PP p")}
                          </p>
                        </TableCell>
                        <TableCell className="hidden px-2.5 py-2.5 md:table-cell">
                          <p className="truncate font-semibold text-cyan-300" title={pay.supplier_name ?? undefined}>
                            {pay.supplier_name || "No supplier"}
                          </p>
                        </TableCell>
                        <TableCell className="px-2.5 py-2.5 text-right">
                          <p className="truncate font-display font-bold tabular-nums text-emerald-300">
                            {formatCurrency(toNumber(pay.amount))}
                          </p>
                          <p className={cn("truncate text-xs font-bold tabular-nums", statusColor)} title={status}>
                            {status}
                          </p>
                        </TableCell>
                        <TableCell className="px-1.5 py-2.5">
                          <div className="flex items-center justify-end gap-1">
                            <Button type="button" size="icon-sm" variant="outline" onClick={() => openEdit(pay)} title="Edit payment" aria-label="Edit payment">
                              <Pencil className="size-4" />
                            </Button>
                            <ConfirmDeleteButton
                              iconOnly
                              ariaLabel="Delete payment"
                              title="Delete this payment?"
                              description={`${formatCurrency(toNumber(pay.amount))} paid on ${pay.medicine_name} will be removed and the credit restored.`}
                              onConfirm={() => removePayment(pay)}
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
              page={pagedPayments.safePage}
              pageSize={PAGE_SIZE}
              totalCount={pagedPayments.totalCount}
              onPageChange={setPayPage}
              itemLabel="payments"
            />
          </div>
        ) : (
          <EmptyState icon={History} tint="violet" title="No payments yet" description="Payments you record above will be listed here." />
        )}
      </WorkspacePanel>

      <MedicineSheet line={detail} onClose={() => setDetail(null)} />
      <RecordSheet
        record={payDetail}
        onClose={() => setPayDetail(null)}
        view={(pay) => {
          const owed = toNumber(pay.credit_amount);
          return {
            lead: paymentLead,
            title: pay.medicine_name,
            subtitle: pay.supplier_name || "No supplier",
            body: (
              <>
                <Headline label="Amount paid" value={formatCurrency(toNumber(pay.amount))} color="text-emerald-300" border="border-emerald-400/60" />
                <DetailBlock
                  title="Payment"
                  icon={History}
                  tone="bg-violet-600"
                  rows={[
                    ["Paid on", format(parseISO(pay.created_at), "PP p")],
                    ["Recorded by", pay.recorded_by || "—", "text-cyan-300"],
                    ["Batch", pay.batch_number || "—"],
                    ["Still owed now", owed > 0.01 ? formatCurrency(owed) : "Fully paid", owed > 0.01 ? "text-rose-300" : "text-emerald-300"],
                  ]}
                />
              </>
            ),
          };
        }}
      />

      <Dialog open={editing !== null} onOpenChange={(open) => !open && !savingEdit && setEditing(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Pencil className="size-4" /> Edit payment
            </DialogTitle>
            <DialogDescription>
              {editing ? `${editing.medicine_name} — the most this payment can be is ${formatCurrency(editCeiling)}.` : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <FieldLabel icon={BadgeCheck} tone="emerald">Fully paid</FieldLabel>
              <label className="flex h-11 items-center gap-2.5">
                <Switch
                  checked={editFull}
                  onCheckedChange={(checked) => {
                    setEditFull(checked);
                    if (checked) setEditAmount(editCeiling.toFixed(2));
                  }}
                />
                <span className={cn("text-xs font-bold", editFull ? "text-emerald-200" : "text-white/55")}>{editFull ? "On" : "Off"}</span>
              </label>
            </div>
            <div>
              <FieldLabel icon={Banknote} tone="pink">Amount paid</FieldLabel>
              <Input
                type="number"
                inputMode="decimal"
                min={0}
                max={editCeiling || undefined}
                step="0.01"
                value={editFull ? editCeiling.toFixed(2) : editAmount}
                readOnly={editFull}
                onChange={(e) => setEditAmount(e.target.value)}
                className={cn("h-11", editFull && "cursor-not-allowed opacity-80")}
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={savingEdit} onClick={() => setEditing(null)}>Cancel</Button>
            <Button type="button" disabled={savingEdit} onClick={() => void saveEdit()}>{savingEdit ? "Saving…" : "Save payment"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
