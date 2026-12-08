"use client";

import { useState } from "react";
import { format, parseISO } from "date-fns";
import { Mail, PanelRightOpen, Phone, Pill, ReceiptText } from "lucide-react";

import { InitialsAvatar } from "@/components/manager/kit";
import { DetailBlock } from "@/components/manager/report/CreditMedicine";
import { Button } from "@/components/ui/button";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { InvoiceData, MedicineData, SupplierData } from "@/lib/actions";
import { formatCurrency } from "@/lib/format";
import { creditDue } from "@/lib/inventory";
import { stockStatus, stockText } from "@/lib/packSelling";
import { cn } from "@/lib/utils";

export type SupplierRecord = {
  supplier: SupplierData;
  medicines: MedicineData[];
  invoices: InvoiceData[];
};

/** What is still owed on stock lines and on unpaid invoices. */
export function supplierTotals({ medicines, invoices }: SupplierRecord) {
  return {
    stockOwed: medicines.reduce((sum, m) => sum + creditDue(m), 0),
    invoiceOwed: invoices
      .filter((i) => i.invoice_status === "unpaid")
      .reduce((sum, i) => sum + Number(i.invoice_amount || 0), 0),
  };
}

const dateText = (value?: string | null) => (value ? format(parseISO(value), "PP") : "—");

function Figures({ record }: { record: SupplierRecord }) {
  const { stockOwed, invoiceOwed } = supplierTotals(record);
  return (
    <div className="grid grid-cols-2 gap-2">
      {[
        ["Medicines", String(record.medicines.length), "text-cyan-300"],
        ["Invoices", String(record.invoices.length), "text-sky-200"],
        ["Owed on stock", formatCurrency(stockOwed), stockOwed ? "text-rose-300" : "text-emerald-300"],
        ["Unpaid invoices", formatCurrency(invoiceOwed), invoiceOwed ? "text-rose-300" : "text-emerald-300"],
      ].map(([label, value, color]) => (
        <div key={label} className="min-w-0 rounded-xl bg-[var(--base-deep)] px-3 py-2">
          <p className="text-[0.62rem] font-extrabold uppercase tracking-[0.12em] text-amber-300">{label}</p>
          <p className={cn("truncate text-sm font-bold tabular-nums", color)}>{value}</p>
        </div>
      ))}
    </div>
  );
}

/** Supplier name in the table: hover for a summary, click for the full detail. */
export function SupplierCell({ record, onOpen }: { record: SupplierRecord; onOpen: () => void }) {
  const { supplier } = record;
  const [hover, setHover] = useState(false);
  const open = () => {
    setHover(false);
    onOpen();
  };

  return (
    <HoverCard open={hover} onOpenChange={setHover} openDelay={150} closeDelay={150}>
      <HoverCardTrigger asChild>
        <button type="button" onClick={open} className="flex w-full min-w-0 cursor-pointer items-center gap-2.5 text-left">
          <InitialsAvatar name={supplier.supplier_name} className="hidden shrink-0 sm:flex" />
          <span className="truncate font-bold text-white underline-offset-4 hover:underline">{supplier.supplier_name}</span>
        </button>
      </HoverCardTrigger>
      <HoverCardContent className="w-80 overflow-hidden p-0">
        <header className="flex items-center gap-3 border-b border-[var(--base-edge)] bg-[var(--base-header)] px-4 py-3">
          <InitialsAvatar name={supplier.supplier_name} className="size-11 shrink-0 rounded-xl text-sm" />
          <div className="min-w-0 space-y-0.5">
            <p className="truncate font-display text-base font-bold text-white">{supplier.supplier_name}</p>
            <p className="truncate text-xs font-semibold text-cyan-200">{supplier.supplier_phone || "No phone"}</p>
          </div>
        </header>
        <div className="space-y-3 p-4">
          <Figures record={record} />
          <div className="flex justify-end">
            <Button
              type="button"
              size="sm"
              className="gap-1.5 bg-none bg-emerald-400 font-bold text-[#06231a] hover:bg-emerald-300"
              onClick={open}
            >
              <PanelRightOpen className="size-4" />
              Open detail
            </Button>
          </div>
        </div>
      </HoverCardContent>
    </HoverCard>
  );
}

/** One supplier with every medicine and invoice linked to it. */
export function SupplierSheet({ record, onClose }: { record: SupplierRecord | null; onClose: () => void }) {
  // Keeps the content in place while the sheet slides out.
  const [last, setLast] = useState(record);
  if (record && record.supplier !== last?.supplier) setLast(record);
  const shown = record ?? last;
  if (!shown) return null;

  const { supplier, medicines, invoices } = shown;
  const chip = "inline-flex min-w-0 items-center gap-1.5 rounded-full bg-[var(--base-deep)] px-2.5 py-1 text-xs font-bold";

  return (
    <Sheet open={!!record} onOpenChange={(next) => !next && onClose()}>
      <SheetContent className="gap-0 overflow-y-auto bg-none bg-[var(--base-panel)] data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
        <SheetHeader className="gap-3 border-b border-[var(--base-edge)] bg-[var(--base-header)] p-5 pr-12">
          <div className="flex items-center gap-3.5">
            <InitialsAvatar name={supplier.supplier_name} className="size-14 shrink-0 rounded-2xl text-lg" />
            <div className="min-w-0 space-y-1">
              <SheetTitle className="break-words font-display text-xl font-extrabold text-white">{supplier.supplier_name}</SheetTitle>
              <SheetDescription className="text-sm font-semibold text-cyan-200">
                {supplier.created_at ? `Added ${dateText(supplier.created_at)}` : "Supplier"}
              </SheetDescription>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {supplier.supplier_phone ? (
              <a href={`tel:${supplier.supplier_phone}`} className={cn(chip, "text-emerald-300 hover:underline")}>
                <Phone className="size-3.5" />
                {supplier.supplier_phone}
              </a>
            ) : null}
            {supplier.supplier_email ? (
              <a href={`mailto:${supplier.supplier_email}`} className={cn(chip, "break-all text-cyan-300 hover:underline")}>
                <Mail className="size-3.5 shrink-0" />
                {supplier.supplier_email}
              </a>
            ) : null}
          </div>
        </SheetHeader>

        <div className="space-y-4 p-5">
          <Figures record={shown} />

          <DetailBlock title={`Medicines (${medicines.length})`} icon={Pill} tone="bg-emerald-600">
            {medicines.length ? (
              <ul className="divide-y divide-[var(--base-divider)] px-4">
                {medicines.map((m) => {
                  const status = stockStatus(m);
                  const owed = creditDue(m);
                  return (
                    <li key={m.id} className="flex items-start justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-white">{m.name}</p>
                        <p className="text-xs text-sky-200">
                          Batch {m.batch_number || "—"} · expires {dateText(m.expiry_date)}
                        </p>
                        <p
                          className={cn(
                            "text-xs font-bold",
                            status === "out" ? "text-rose-300" : status === "critical" ? "text-amber-300" : "text-cyan-300",
                          )}
                        >
                          {status === "out" ? "Out of stock" : stockText(m)}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-sm font-bold tabular-nums text-emerald-300">{formatCurrency(m.price)}</p>
                        {owed > 0.005 ? (
                          <p className="text-xs font-bold tabular-nums text-rose-300">Owes {formatCurrency(owed)}</p>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="p-4 text-sm text-sky-200">No medicines from this supplier yet.</p>
            )}
          </DetailBlock>

          <DetailBlock title={`Invoices (${invoices.length})`} icon={ReceiptText} tone="bg-sky-600">
            {invoices.length ? (
              <ul className="divide-y divide-[var(--base-divider)] px-4">
                {invoices.map((i) => (
                  <li key={i.id} className="flex items-start justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-white">{i.invoice_number}</p>
                      <p className="text-xs text-sky-200">{dateText(i.invoice_date)}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-sm font-bold tabular-nums text-white">{formatCurrency(i.invoice_amount)}</p>
                      <p className={cn("text-xs font-bold", i.invoice_status === "paid" ? "text-emerald-300" : "text-rose-300")}>
                        {i.invoice_status === "paid" ? "Paid" : "On credit"}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="p-4 text-sm text-sky-200">No invoices from this supplier yet.</p>
            )}
          </DetailBlock>
        </div>
      </SheetContent>
    </Sheet>
  );
}
