"use client";

import { useState, type ReactNode } from "react";
import { PanelRightOpen, type LucideIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

/** The green "Add ..." button used in section headings. */
export const addButtonClass = "gap-1.5 bg-none bg-emerald-400 font-bold text-[#06231a] hover:bg-emerald-300";

export const pillClass = "inline-flex max-w-full items-center rounded-full border px-2 py-0.5 text-[0.68rem] font-bold";

/** Name in a table: hover for a summary, click for the full detail. */
export function RecordHover({
  lead,
  title,
  subtitle,
  tiles,
  note,
  onOpen,
  titleClassName = "text-white",
}: {
  lead: ReactNode;
  title: string;
  subtitle: string;
  tiles: [label: string, value: string, color: string][];
  note?: string;
  onOpen: () => void;
  titleClassName?: string;
}) {
  const [hover, setHover] = useState(false);
  const open = () => {
    setHover(false);
    onOpen();
  };

  return (
    <HoverCard open={hover} onOpenChange={setHover} openDelay={150} closeDelay={150}>
      <HoverCardTrigger asChild>
        <button type="button" onClick={open} className="flex w-full min-w-0 cursor-pointer items-center gap-2.5 text-left">
          <span className="hidden shrink-0 sm:block">{lead}</span>
          <span className={cn("truncate font-bold underline-offset-4 hover:underline", titleClassName)}>{title}</span>
        </button>
      </HoverCardTrigger>
      <HoverCardContent className="w-80 overflow-hidden p-0">
        <header className="flex items-center gap-3 border-b border-[var(--base-edge)] bg-[var(--base-header)] px-4 py-3">
          <span className="shrink-0">{lead}</span>
          <div className="min-w-0 space-y-0.5">
            <p className="truncate font-display text-base font-bold text-white">{title}</p>
            <p className="truncate text-xs font-semibold text-cyan-200">{subtitle}</p>
          </div>
        </header>
        <div className="space-y-3 p-4">
          <div className="grid grid-cols-2 gap-2">
            {tiles.map(([label, value, color]) => (
              <div key={label} className="min-w-0 rounded-xl bg-[var(--base-deep)] px-3 py-2">
                <p className="text-[0.62rem] font-extrabold uppercase tracking-[0.12em] text-amber-300">{label}</p>
                <p className={cn("truncate text-sm font-bold tabular-nums", color)}>{value}</p>
              </div>
            ))}
          </div>
          {note ? <p className="line-clamp-3 text-xs leading-5 text-sky-200">{note}</p> : null}
          <div className="flex justify-end">
            <Button type="button" size="sm" className={addButtonClass} onClick={open}>
              <PanelRightOpen className="size-4" />
              Open detail
            </Button>
          </div>
        </div>
      </HoverCardContent>
    </HoverCard>
  );
}

/** Right-hand detail sheet. Keeps its content in place while it slides out. */
export function RecordSheet<T>({
  record,
  onClose,
  view,
  className = "data-[side=right]:sm:max-w-lg",
  keepOpenOutside = false,
}: {
  record: T | null;
  onClose: () => void;
  view: (record: T) => { lead: ReactNode; title: string; subtitle: string; chips?: ReactNode; body: ReactNode; footer?: ReactNode };
  className?: string;
  /** For sheets with a form: a stray click outside must not discard it. */
  keepOpenOutside?: boolean;
}) {
  const [last, setLast] = useState(record);
  if (record && record !== last) setLast(() => record);
  const shown = record ?? last;
  if (!shown) return null;
  const { lead, title, subtitle, chips, body, footer } = view(shown);

  return (
    <Sheet open={!!record} onOpenChange={(next) => !next && onClose()}>
      <SheetContent
        onInteractOutside={keepOpenOutside ? (event) => event.preventDefault() : undefined}
        className={cn("gap-0 overflow-y-auto bg-none bg-[var(--base-panel)] data-[side=right]:w-full", className)}
      >
        <SheetHeader className="gap-3 border-b border-[var(--base-edge)] bg-[var(--base-header)] p-5 pr-12">
          <div className="flex items-center gap-3.5">
            <span className="shrink-0">{lead}</span>
            <div className="min-w-0 space-y-1">
              <SheetTitle className="break-words font-display text-xl font-extrabold text-white">{title}</SheetTitle>
              <SheetDescription className="text-sm font-semibold text-cyan-200">{subtitle}</SheetDescription>
            </div>
          </div>
          {chips ? <div className="flex flex-wrap gap-2">{chips}</div> : null}
        </SheetHeader>
        <div className="space-y-4 p-5">{body}</div>
        {footer ? (
          <div className="sticky bottom-0 z-10 mt-auto flex flex-wrap justify-end gap-2 border-t border-[var(--base-edge)] bg-[var(--base-main)] px-5 py-3.5">
            {footer}
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

/** The large figure at the top of a detail sheet. */
export function Headline({ label, value, color, border }: { label: string; value: string; color: string; border: string }) {
  return (
    <section className={cn("rounded-2xl border bg-[var(--base-main)] p-4", border)}>
      <p className="text-[0.65rem] font-extrabold uppercase tracking-[0.14em] text-amber-300">{label}</p>
      <p className={cn("break-words font-display text-3xl font-extrabold tabular-nums", color)}>{value}</p>
    </section>
  );
}

/** Dialog used for entry forms: coloured header, scrolling body, fixed footer. */
export function FormDialog({
  open,
  onOpenChange,
  icon: Icon,
  tint,
  title,
  description,
  children,
  footer,
  className = "sm:max-w-5xl",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  icon: LucideIcon;
  tint: string;
  title: string;
  description: string;
  children: ReactNode;
  footer: ReactNode;
  className?: string;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        onInteractOutside={(event) => event.preventDefault()}
        className={cn("flex max-h-[92vh] min-w-0 flex-col gap-0 overflow-hidden bg-none bg-[var(--base-panel)] p-0 text-white", className)}
      >
        <DialogHeader className="border-b border-[var(--base-edge)] bg-[var(--base-header)] px-5 py-4 pr-14 sm:px-6">
          <div className="flex items-center gap-3">
            <span className={cn("tint-icon flex size-11 shrink-0 items-center justify-center rounded-2xl", `tint-${tint}`)}>
              <Icon className="size-5" />
            </span>
            <div>
              <DialogTitle className="font-display text-xl font-extrabold text-white">{title}</DialogTitle>
              <DialogDescription className="text-sm font-medium text-cyan-200">{description}</DialogDescription>
            </div>
          </div>
        </DialogHeader>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6">{children}</div>
        <footer className="flex flex-col items-center justify-between gap-3 border-t border-[var(--base-edge)] bg-[var(--base-main)] px-5 py-3.5 sm:flex-row sm:px-6">
          {footer}
        </footer>
      </DialogContent>
    </Dialog>
  );
}
