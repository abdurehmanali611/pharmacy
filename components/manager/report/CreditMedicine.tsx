"use client";

import { useState } from "react";
import { format, parseISO } from "date-fns";
import {
  Boxes,
  Building2,
  CalendarClock,
  FileText,
  Flame,
  Mail,
  PanelRightOpen,
  Phone,
  Tags,
  type LucideIcon,
} from "lucide-react";

import { DosageTag } from "@/components/DosageTag";
import { InitialsAvatar } from "@/components/manager/kit";
import { Button } from "@/components/ui/button";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { DRUG_CATEGORIES } from "@/constants";
import type { MedicineData } from "@/lib/actions";
import { formatCurrency } from "@/lib/format";
import {
  creditDue,
  daysToExpiry,
  EXPIRY_TONE_CLASSES,
  expiryLabel,
  expiryTone,
  paidAmount,
  receivedQuantity,
  totalCost,
} from "@/lib/inventory";
import {
  criticalText,
  isSplittable,
  looseName,
  packName,
  packSize,
  plural,
  stockText,
  unitPrice,
} from "@/lib/packSelling";
import { cn } from "@/lib/utils";

export const categoryName = (value?: string) =>
  DRUG_CATEGORIES.find((c) => c.value === value)?.name ?? (value || "Uncategorized");

const dateText = (value?: string | null) => (value ? format(parseISO(value), "PP") : "—");

type Row = [label: string, value: React.ReactNode, color?: string];

const paidShare = (m: MedicineData) => {
  const cost = totalCost(m);
  return cost ? Math.min(100, Math.round((paidAmount(m) / cost) * 100)) : 0;
};

function ExpiryChip({ date }: { date?: string | null }) {
  const days = daysToExpiry(date);
  return (
    <span className={cn("inline-flex rounded-full border px-2.5 py-0.5 text-xs font-bold", EXPIRY_TONE_CLASSES[expiryTone(days)])}>
      {expiryLabel(days)}
    </span>
  );
}

function PaidBar({ m }: { m: MedicineData }) {
  const share = paidShare(m);
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs font-bold">
        <span className="text-emerald-300">{share}% paid</span>
        <span className="text-rose-300">{100 - share}% owed</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-rose-500/70">
        <div className="h-full rounded-full bg-emerald-400" style={{ width: `${share}%` }} />
      </div>
    </div>
  );
}

/** Medicine name in a table: hover for a summary, click for the full detail. */
export function MedicineCell({ m, onOpen }: { m: MedicineData; onOpen: () => void }) {
  const [hover, setHover] = useState(false);
  const open = () => {
    setHover(false);
    onOpen();
  };

  return (
    <HoverCard open={hover} onOpenChange={setHover} openDelay={150} closeDelay={150}>
      <HoverCardTrigger asChild>
        <button type="button" onClick={open} className="flex w-full min-w-0 cursor-pointer items-center gap-2.5 text-left">
          {m.image_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={m.image_url} alt="" className="hidden size-9 shrink-0 rounded-xl bg-white object-cover lg:block" />
          ) : (
            <InitialsAvatar name={m.name} className="hidden size-9 shrink-0 rounded-xl text-xs lg:flex" />
          )}
          <span className="min-w-0 space-y-0.5">
            <span className="flex min-w-0 items-center gap-1.5">
              <span className="truncate font-bold text-white underline-offset-4 hover:underline">{m.name}</span>
              <DosageTag value={m.dosage} />
            </span>
            <span className="block truncate text-xs text-sky-200">
              {categoryName(m.category)} · Batch {m.batch_number || "—"}
            </span>
          </span>
        </button>
      </HoverCardTrigger>
      <HoverCardContent className="w-80 overflow-hidden p-0">
        <header className="flex items-center gap-3 border-b border-[var(--base-edge)] bg-[var(--base-header)] px-4 py-3">
          <InitialsAvatar name={m.name} className="size-11 shrink-0 rounded-xl text-sm" />
          <div className="min-w-0 space-y-0.5">
            <p className="truncate font-display text-base font-bold text-white">{m.name}</p>
            <p className="truncate text-xs font-semibold text-cyan-200">{m.supplier_name || "No supplier"}</p>
          </div>
        </header>
        <div className="space-y-3 p-4">
          <div className="grid grid-cols-2 gap-2">
            {[
              ["In stock", stockText(m), "text-cyan-300"],
              ["Selling price", formatCurrency(unitPrice(m)), "text-emerald-300"],
              ["Expires", dateText(m.expiry_date), "text-white"],
              ["Still owed", formatCurrency(creditDue(m)), "text-rose-300"],
            ].map(([label, value, color]) => (
              <div key={label} className="min-w-0 rounded-xl bg-[var(--base-deep)] px-3 py-2">
                <p className="text-[0.62rem] font-extrabold uppercase tracking-[0.12em] text-amber-300">{label}</p>
                <p className={cn("truncate text-sm font-bold tabular-nums", color)}>{value}</p>
              </div>
            ))}
          </div>
          <PaidBar m={m} />
          <div className="flex items-center justify-between gap-2">
            <ExpiryChip date={m.expiry_date} />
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

export function DetailBlock({
  title,
  icon: Icon,
  tone,
  rows,
  children,
}: {
  title: string;
  icon: LucideIcon;
  tone: string;
  rows?: Row[];
  children?: React.ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-[var(--base-border)] bg-[var(--base-main)]">
      <h3 className="flex items-center gap-2.5 border-b border-[var(--base-border)] bg-[var(--base-raised)] px-4 py-2.5 text-sm font-bold text-white">
        <span className={cn("flex size-7 items-center justify-center rounded-lg text-white", tone)}>
          <Icon className="size-4" />
        </span>
        {title}
      </h3>
      {rows ? (
        <dl className="divide-y divide-[var(--base-divider)] px-4">
          {rows.map(([label, value, color]) => (
            <div key={label} className="flex items-center justify-between gap-4 py-2.5">
              <dt className="shrink-0 text-sm text-sky-200">{label}</dt>
              <dd className={cn("min-w-0 break-words text-right text-sm font-bold tabular-nums", color ?? "text-white")}>{value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {children}
    </section>
  );
}

/** Everything recorded about one stock line. */
export function MedicineSheet({
  line,
  onClose,
}: {
  /** `priority` is only set for lines in the credit ledger. */
  line: { m: MedicineData; priority?: number; age: number } | null;
  onClose: () => void;
}) {
  // Keeps the content in place while the sheet slides out.
  const [last, setLast] = useState(line);
  if (line && line.m !== last?.m) setLast(line);
  const shown = line ?? last;
  if (!shown) return null;

  const { m, priority, age } = shown;
  const splittable = isSplittable(m);
  const owed = creditDue(m) > 0.005;
  const packs = (count: number) => `${count} ${plural(packName(m), count)}`;
  const chip = "rounded-full bg-[var(--base-deep)] px-2.5 py-1 text-xs font-bold";

  return (
    <Sheet open={!!line} onOpenChange={(next) => !next && onClose()}>
      <SheetContent className="gap-0 overflow-y-auto bg-none bg-[var(--base-panel)] data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
        <SheetHeader className="gap-3 border-b border-[var(--base-edge)] bg-[var(--base-header)] p-5 pr-12">
          <div className="flex items-center gap-3.5">
            <InitialsAvatar name={m.name} className="size-14 shrink-0 rounded-2xl text-lg" />
            <div className="min-w-0 space-y-1">
              <SheetTitle className="break-words font-display text-xl font-extrabold text-white">{m.name}</SheetTitle>
              <SheetDescription className="text-sm font-semibold text-cyan-200">
                {m.supplier_name || "No supplier"}
              </SheetDescription>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {priority == null ? null : priority === 1 ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-2.5 py-1 text-xs font-bold text-white">
                <Flame className="size-3" />
                Pay first
              </span>
            ) : (
              <span className={cn(chip, "text-amber-300")}>Priority #{priority}</span>
            )}
            <span className={cn(chip, "text-emerald-300")}>{categoryName(m.category)}</span>
            <span className={cn(chip, "text-sky-200")}>Batch {m.batch_number || "—"}</span>
            <DosageTag value={m.dosage} />
          </div>
        </SheetHeader>

        <div className="space-y-4 p-5">
          <section className={cn("space-y-4 rounded-2xl border bg-[var(--base-main)] p-4", owed ? "border-rose-400/60" : "border-emerald-400/60")}>
            <div>
              <p className="text-[0.65rem] font-extrabold uppercase tracking-[0.14em] text-amber-300">{owed ? "Still owed" : "Fully paid"}</p>
              <p className={cn("font-display text-3xl font-extrabold tabular-nums", owed ? "text-rose-300" : "text-emerald-300")}>
                {formatCurrency(owed ? creditDue(m) : totalCost(m))}
              </p>
              <p className="text-xs font-semibold text-sky-200">
                {age} day{age === 1 ? "" : "s"} old · received {dateText(m.created_at)}
              </p>
            </div>
            <PaidBar m={m} />
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-[var(--base-deep)] px-3 py-2">
                <p className="text-xs text-sky-200">Total cost</p>
                <p className="font-bold tabular-nums text-white">{formatCurrency(totalCost(m))}</p>
              </div>
              <div className="rounded-xl bg-[var(--base-deep)] px-3 py-2">
                <p className="text-xs text-sky-200">Paid so far</p>
                <p className="font-bold tabular-nums text-emerald-300">{formatCurrency(paidAmount(m))}</p>
              </div>
            </div>
          </section>

          {m.image_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={m.image_url} alt={m.name} className="max-h-56 w-full rounded-2xl bg-white object-contain p-2" />
          ) : null}

          <DetailBlock
            title="Stock"
            icon={Boxes}
            tone="bg-cyan-600"
            rows={[
              ["In stock", stockText(m), "text-cyan-300"],
              ["Received", packs(receivedQuantity(m)), "text-cyan-300"],
              ["In dispensary", packs(Number(m.dispensary_quantity || 0))],
              ["Critical level", m.critical_amount == null ? "Not set" : criticalText(m), "text-amber-300"],
              ...(splittable
                ? ([[`Per ${packName(m)}`, `${packSize(m)} ${plural(looseName(m), packSize(m))}`]] as Row[])
                : []),
            ]}
          />
          <DetailBlock
            title="Expiry"
            icon={CalendarClock}
            tone="bg-amber-600"
            rows={[
              ["Expiry date", dateText(m.expiry_date)],
              ["Status", <ExpiryChip key="status" date={m.expiry_date} />],
            ]}
          />
          <DetailBlock
            title="Pricing"
            icon={Tags}
            tone="bg-emerald-600"
            rows={[
              ["Cost price", formatCurrency(Number(m.cost || 0)), "text-sky-200"],
              [`Price per ${packName(m)}`, formatCurrency(unitPrice(m)), "text-emerald-300"],
              ...(splittable
                ? ([[`Price per ${looseName(m)}`, formatCurrency(unitPrice(m, "loose")), "text-emerald-300"]] as Row[])
                : []),
            ]}
          />
          <DetailBlock title="Supplier" icon={Building2} tone="bg-violet-600" rows={[["Name", m.supplier_name || "—"]]}>
            {m.supplier_phone || m.supplier_email ? (
              <div className="flex flex-wrap gap-2 border-t border-[var(--base-divider)] p-4">
                {m.supplier_phone ? (
                  <a href={`tel:${m.supplier_phone}`} className={cn(chip, "inline-flex items-center gap-1.5 text-emerald-300 hover:underline")}>
                    <Phone className="size-3.5" />
                    {m.supplier_phone}
                  </a>
                ) : null}
                {m.supplier_email ? (
                  <a href={`mailto:${m.supplier_email}`} className={cn(chip, "inline-flex min-w-0 items-center gap-1.5 break-all text-cyan-300 hover:underline")}>
                    <Mail className="size-3.5 shrink-0" />
                    {m.supplier_email}
                  </a>
                ) : null}
              </div>
            ) : null}
          </DetailBlock>
          {m.description ? (
            <DetailBlock title="Description" icon={FileText} tone="bg-sky-600">
              <p className="whitespace-pre-line break-words p-4 text-sm leading-relaxed text-sky-100">{m.description}</p>
            </DetailBlock>
          ) : null}
        </div>
      </SheetContent>
    </Sheet>
  );
}
