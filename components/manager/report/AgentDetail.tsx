"use client";

import { useState } from "react";
import { format, parseISO } from "date-fns";
import { Clock3, Crown, PanelRightOpen, Pill, ReceiptText, ShieldCheck, Wallet } from "lucide-react";

import { InitialsAvatar } from "@/components/manager/kit";
import { DetailBlock } from "@/components/manager/report/CreditMedicine";
import type { AgentStats } from "@/components/manager/sections/SalesAgentReportsSection";
import { Button } from "@/components/ui/button";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { formatCurrency } from "@/lib/format";
import { trimNumber } from "@/lib/packSelling";
import { cn } from "@/lib/utils";

const handle = (a: AgentStats) => (a.removed ? "Former agent" : a.username ? `@${a.username}` : "No username");
const hourText = (hour: number | null) => (hour == null ? "—" : `${String(hour).padStart(2, "0")}:00`);
const lastSaleText = (a: AgentStats) => (a.lastSale ? format(new Date(a.lastSale), "PP p") : "—");

function ShareBar({ share }: { share: number }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs font-bold">
        <span className="text-emerald-300">{share.toFixed(0)}% of team revenue</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-[var(--base-deep)]">
        <div className="h-full rounded-full bg-emerald-400" style={{ width: `${Math.min(100, share)}%` }} />
      </div>
    </div>
  );
}

/** Agent name in the leaderboard: hover for a summary, click for the full detail. */
export function AgentCell({ a, onOpen }: { a: AgentStats; onOpen: () => void }) {
  const [hover, setHover] = useState(false);
  const open = () => {
    setHover(false);
    onOpen();
  };

  return (
    <HoverCard open={hover} onOpenChange={setHover} openDelay={150} closeDelay={150}>
      <HoverCardTrigger asChild>
        <button type="button" onClick={open} className="flex w-full min-w-0 cursor-pointer items-center gap-2 text-left">
          <InitialsAvatar name={a.name} className="hidden shrink-0 md:flex" />
          <span className="min-w-0">
            <span className="block truncate font-bold text-white underline-offset-4 hover:underline">{a.name}</span>
            <span className="block truncate text-xs text-sky-200">{handle(a)}</span>
          </span>
        </button>
      </HoverCardTrigger>
      <HoverCardContent className="w-80 overflow-hidden p-0">
        <header className="flex items-center gap-3 border-b border-[var(--base-edge)] bg-[var(--base-header)] px-4 py-3">
          <InitialsAvatar name={a.name} className="size-11 shrink-0 rounded-xl text-sm" />
          <div className="min-w-0 space-y-0.5">
            <p className="truncate font-display text-base font-bold text-white">{a.name}</p>
            <p className="truncate text-xs font-semibold text-cyan-200">{handle(a)}</p>
          </div>
        </header>
        <div className="space-y-3 p-4">
          <div className="grid grid-cols-2 gap-2">
            {[
              ["Revenue", formatCurrency(a.revenue), "text-emerald-300"],
              ["Profit", formatCurrency(a.profit), "text-lime-300"],
              ["Sales", String(a.receipts), "text-cyan-300"],
              ["Avg sale", formatCurrency(a.avgReceipt), "text-sky-200"],
            ].map(([label, value, color]) => (
              <div key={label} className="min-w-0 rounded-xl bg-[var(--base-deep)] px-3 py-2">
                <p className="text-[0.62rem] font-extrabold uppercase tracking-[0.12em] text-amber-300">{label}</p>
                <p className={cn("truncate text-sm font-bold tabular-nums", color)}>{value}</p>
              </div>
            ))}
          </div>
          <ShareBar share={a.share} />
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

/** Everything measured about one agent in the chosen period. */
export function AgentSheet({
  line,
  onClose,
}: {
  line: { a: AgentStats; rank: number } | null;
  onClose: () => void;
}) {
  // Keeps the content in place while the sheet slides out.
  const [last, setLast] = useState(line);
  if (line && line.a !== last?.a) setLast(line);
  const shown = line ?? last;
  if (!shown) return null;

  const { a, rank } = shown;
  const peak = Math.max(...a.hours, 1);
  const chip = "rounded-full bg-[var(--base-deep)] px-2.5 py-1 text-xs font-bold";

  return (
    <Sheet open={!!line} onOpenChange={(next) => !next && onClose()}>
      <SheetContent className="gap-0 overflow-y-auto bg-none bg-[var(--base-panel)] data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
        <SheetHeader className="gap-3 border-b border-[var(--base-edge)] bg-[var(--base-header)] p-5 pr-12">
          <div className="flex items-center gap-3.5">
            <InitialsAvatar name={a.name} className="size-14 shrink-0 rounded-2xl text-lg" />
            <div className="min-w-0 space-y-1">
              <SheetTitle className="break-words font-display text-xl font-extrabold text-white">{a.name}</SheetTitle>
              <SheetDescription className="text-sm font-semibold text-cyan-200">{handle(a)}</SheetDescription>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className={cn(chip, "inline-flex items-center gap-1 text-amber-300")}>
              {rank === 1 && a.revenue > 0 ? <Crown className="size-3" /> : null}
              Rank #{rank}
            </span>
            <span className={cn(chip, "text-emerald-300")}>{a.activeDays} active day{a.activeDays === 1 ? "" : "s"}</span>
          </div>
        </SheetHeader>

        <div className="space-y-4 p-5">
          <section className="space-y-4 rounded-2xl border border-emerald-400/60 bg-[var(--base-main)] p-4">
            <div>
              <p className="text-[0.65rem] font-extrabold uppercase tracking-[0.14em] text-amber-300">Revenue</p>
              <p className="font-display text-3xl font-extrabold tabular-nums text-emerald-300">{formatCurrency(a.revenue)}</p>
              <p className="text-xs font-semibold text-sky-200">Last sale {lastSaleText(a)}</p>
            </div>
            <ShareBar share={a.share} />
          </section>

          <DetailBlock
            title="Sales"
            icon={ReceiptText}
            tone="bg-cyan-600"
            rows={[
              ["Sales made", a.receipts, "text-cyan-300"],
              ["Sale lines", a.lines, "text-cyan-300"],
              ["Units sold", trimNumber(a.units), "text-cyan-300"],
              ["Average sale", formatCurrency(a.avgReceipt), "text-sky-200"],
            ]}
          />
          <DetailBlock
            title="Money"
            icon={Wallet}
            tone="bg-emerald-600"
            rows={[
              ["Profit", formatCurrency(a.profit), "text-lime-300"],
              ["Discounts given", formatCurrency(a.discountGiven), "text-pink-300"],
              ["Discounted lines", a.discountedLines, "text-pink-300"],
            ]}
          />
          <DetailBlock
            title="Rules and approvals"
            icon={ShieldCheck}
            tone="bg-violet-600"
            rows={[
              ["Rule sales", a.ruleLines],
              ["Held sales", a.held],
              ["Approved", a.settled, "text-emerald-300"],
              ["Rejected", a.rejected, "text-rose-300"],
            ]}
          />
          <DetailBlock
            title="Timing"
            icon={Clock3}
            tone="bg-amber-600"
            rows={[
              ["Busiest hour", hourText(a.peakHour), "text-amber-300"],
              [
                "Best day",
                a.bestDay ? `${format(parseISO(a.bestDay.date), "PP")} · ${formatCurrency(a.bestDay.revenue)}` : "—",
              ],
            ]}
          >
            <div className="border-t border-[var(--base-divider)] p-4">
              <div className="flex h-28 gap-0.5 pt-14">
                {a.hours.map((count, hour) => (
                  <div
                    key={hour}
                    tabIndex={0}
                    aria-label={`${hourText(hour)}, ${count} sale line${count === 1 ? "" : "s"}`}
                    className="group relative flex h-full flex-1 items-end rounded-sm outline-none hover:bg-white/10 focus-visible:bg-white/10"
                  >
                    <div
                      className={cn(
                        "w-full rounded-sm group-hover:bg-amber-300 group-focus-visible:bg-amber-300",
                        count ? "bg-cyan-400" : "bg-[var(--base-deep)]",
                      )}
                      style={{ height: `${Math.max(8, (count / peak) * 100)}%` }}
                    />
                    <div
                      role="tooltip"
                      className={cn(
                        "pointer-events-none absolute bottom-full z-10 mb-1.5 hidden whitespace-nowrap rounded-lg border border-[var(--base-edge)] bg-[var(--base-deep)] px-2.5 py-1.5 shadow-lg group-hover:block group-focus-visible:block",
                        hour < 5 ? "left-0" : hour > 18 ? "right-0" : "left-1/2 -translate-x-1/2",
                      )}
                    >
                      <p className="text-xs font-extrabold text-amber-300">
                        {hourText(hour)} – {hourText((hour + 1) % 24)}
                      </p>
                      <p className={cn("text-xs font-bold", count ? "text-cyan-300" : "text-sky-200")}>
                        {count ? `${count} sale line${count === 1 ? "" : "s"}` : "No sales"}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-1 flex justify-between text-[0.65rem] text-sky-200">
                <span>00h</span>
                <span>12h</span>
                <span>23h</span>
              </div>
            </div>
          </DetailBlock>
          <DetailBlock
            title="Top medicines"
            icon={Pill}
            tone="bg-sky-600"
            rows={a.topMedicines.map((t) => [t.name, `${trimNumber(t.qty)} sold`, "text-cyan-300"])}
          >
            {a.topMedicines.length ? null : <p className="px-4 pb-4 pt-2 text-sm text-sky-200">No sales in this period.</p>}
          </DetailBlock>
        </div>
      </SheetContent>
    </Sheet>
  );
}
