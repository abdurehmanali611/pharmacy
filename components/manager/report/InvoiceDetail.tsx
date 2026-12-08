"use client";

import { useState } from "react";
import { format, parseISO } from "date-fns";
import { ExternalLink, FileText, Paperclip, PanelRightOpen, Printer, Receipt } from "lucide-react";

import { DetailBlock } from "@/components/manager/report/CreditMedicine";
import { Button } from "@/components/ui/button";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { InvoiceData } from "@/lib/actions";
import { formatCurrency } from "@/lib/format";
import { isPdfUrl, printDocument } from "@/lib/printDocument";
import { cn } from "@/lib/utils";

const dateText = (value?: string | null) => (value ? format(parseISO(value), "PP") : "—");
const isPaid = (i: InvoiceData) => i.invoice_status === "paid";
const typeText = (i: InvoiceData) => (i.invoice_type === "sale" ? "Sale" : "Purchase");

function Thumb({ invoice, className }: { invoice: InvoiceData; className?: string }) {
  const url = invoice.invoice_image;
  if (url && !isPdfUrl(url)) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="" className={cn("shrink-0 rounded-xl bg-white object-cover", className)} />;
  }
  const Icon = url ? FileText : Receipt;
  return (
    <span className={cn("tint-icon flex shrink-0 items-center justify-center rounded-xl", url ? "tint-rose" : "tint-sky", className)}>
      <Icon className="size-4" />
    </span>
  );
}

/** Invoice number in the table: hover for a summary, click for the full detail. */
export function InvoiceCell({ invoice, onOpen }: { invoice: InvoiceData; onOpen: () => void }) {
  const [hover, setHover] = useState(false);
  const open = () => {
    setHover(false);
    onOpen();
  };

  return (
    <HoverCard open={hover} onOpenChange={setHover} openDelay={150} closeDelay={150}>
      <HoverCardTrigger asChild>
        <button type="button" onClick={open} className="flex w-full min-w-0 cursor-pointer items-center gap-2.5 text-left">
          <Thumb invoice={invoice} className="hidden size-9 sm:flex" />
          <span className="truncate font-bold text-white underline-offset-4 hover:underline">{invoice.invoice_number}</span>
        </button>
      </HoverCardTrigger>
      <HoverCardContent className="w-80 overflow-hidden p-0">
        <header className="flex items-center gap-3 border-b border-[var(--base-edge)] bg-[var(--base-header)] px-4 py-3">
          <Thumb invoice={invoice} className="flex size-11" />
          <div className="min-w-0 space-y-0.5">
            <p className="truncate font-display text-base font-bold text-white">{invoice.invoice_number}</p>
            <p className="truncate text-xs font-semibold text-cyan-200">{invoice.supplier_name || "No supplier"}</p>
          </div>
        </header>
        <div className="space-y-3 p-4">
          <div className="grid grid-cols-2 gap-2">
            {[
              ["Amount", formatCurrency(invoice.invoice_amount), "text-emerald-300"],
              ["Status", isPaid(invoice) ? "Paid" : "Credit", isPaid(invoice) ? "text-emerald-300" : "text-rose-300"],
              ["Date", dateText(invoice.invoice_date), "text-white"],
              ["Type", typeText(invoice), "text-cyan-300"],
            ].map(([label, value, color]) => (
              <div key={label} className="min-w-0 rounded-xl bg-[var(--base-deep)] px-3 py-2">
                <p className="text-[0.62rem] font-extrabold uppercase tracking-[0.12em] text-amber-300">{label}</p>
                <p className={cn("truncate text-sm font-bold tabular-nums", color)}>{value}</p>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-sky-200">
              <Paperclip className="size-3.5" />
              {invoice.invoice_image ? "Document attached" : "No document"}
            </span>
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

/** One invoice with its attached scan. */
export function InvoiceSheet({ invoice, onClose }: { invoice: InvoiceData | null; onClose: () => void }) {
  // Keeps the content in place while the sheet slides out.
  const [last, setLast] = useState(invoice);
  if (invoice && invoice !== last) setLast(invoice);
  const shown = invoice ?? last;
  if (!shown) return null;

  const paid = isPaid(shown);
  const url = shown.invoice_image;
  const chip = "rounded-full bg-[var(--base-deep)] px-2.5 py-1 text-xs font-bold";

  return (
    <Sheet open={!!invoice} onOpenChange={(next) => !next && onClose()}>
      <SheetContent className="gap-0 overflow-y-auto bg-none bg-[var(--base-panel)] data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
        <SheetHeader className="gap-3 border-b border-[var(--base-edge)] bg-[var(--base-header)] p-5 pr-12">
          <div className="flex items-center gap-3.5">
            <Thumb invoice={shown} className="flex size-14" />
            <div className="min-w-0 space-y-1">
              <SheetTitle className="break-words font-display text-xl font-extrabold text-white">{shown.invoice_number}</SheetTitle>
              <SheetDescription className="text-sm font-semibold text-cyan-200">
                {shown.supplier_name || "No supplier"}
              </SheetDescription>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <span className={cn(chip, paid ? "text-emerald-300" : "text-rose-300")}>{paid ? "Paid" : "On credit"}</span>
            <span className={cn(chip, "text-sky-200")}>{typeText(shown)}</span>
          </div>
        </SheetHeader>

        <div className="space-y-4 p-5">
          <section
            className={cn("rounded-2xl border bg-[var(--base-main)] p-4", paid ? "border-emerald-400/60" : "border-rose-400/60")}
          >
            <p className="text-[0.65rem] font-extrabold uppercase tracking-[0.14em] text-amber-300">
              {paid ? "Amount paid" : "Amount owed"}
            </p>
            <p className={cn("font-display text-3xl font-extrabold tabular-nums", paid ? "text-emerald-300" : "text-rose-300")}>
              {formatCurrency(shown.invoice_amount)}
            </p>
          </section>

          <DetailBlock
            title="Details"
            icon={Receipt}
            tone="bg-sky-600"
            rows={[
              ["Invoice date", dateText(shown.invoice_date)],
              ["Type", typeText(shown), "text-cyan-300"],
              ["Payment method", paid ? shown.invoice_payment_method : "Not paid yet"],
              ["Recorded on", dateText(shown.created_at)],
              ["Last updated", dateText(shown.updated_at)],
            ]}
          />

          <DetailBlock title="Document" icon={Paperclip} tone="bg-violet-600">
            {url ? (
              <div className="space-y-3 p-4">
                {isPdfUrl(url) ? (
                  <div className="flex items-center gap-3 rounded-xl bg-[var(--base-deep)] p-4">
                    <FileText className="size-8 text-rose-300" />
                    <p className="text-sm font-bold text-white">Scanned PDF attached</p>
                  </div>
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={url} alt={`Invoice ${shown.invoice_number}`} className="max-h-96 w-full rounded-xl bg-white object-contain" />
                )}
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    className="gap-1.5 bg-none bg-emerald-400 font-bold text-[#06231a] hover:bg-emerald-300"
                    onClick={() => void printDocument(url)}
                  >
                    <Printer className="size-4" />
                    Print
                  </Button>
                  <Button asChild size="sm" variant="outline" className="gap-1.5">
                    <a href={url} target="_blank" rel="noreferrer">
                      <ExternalLink className="size-4" />
                      Open
                    </a>
                  </Button>
                </div>
              </div>
            ) : (
              <p className="p-4 text-sm text-sky-200">No scan or photo attached. Use Edit to add one.</p>
            )}
          </DetailBlock>
        </div>
      </SheetContent>
    </Sheet>
  );
}
