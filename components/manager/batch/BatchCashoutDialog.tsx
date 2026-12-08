"use client";

import { useState } from "react";
import { Trash2, Wallet } from "lucide-react";
import { toast } from "sonner";

import { FormDialog } from "@/components/manager/report/RecordDetail";
import { AddLineBar, LineNumber } from "@/components/manager/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { createBatchCashouts, type createCashout } from "@/lib/actions";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";

const LINE_TINTS = ["violet", "cyan", "pink", "emerald", "amber", "sky"] as const;

type CashoutLine = {
  id: string;
  amount: string;
  reason: string;
};

const createEmptyLine = (): CashoutLine => ({
  id: Math.random().toString(36).substring(2, 9),
  amount: "",
  reason: "",
});

const fieldLabelClass = "text-[0.65rem] font-bold uppercase tracking-[0.14em] text-cyan-200";
const fieldControlClass =
  "h-12 rounded-xl border-white/12 bg-[var(--base-panel)]/85 text-sm text-white shadow-inner shadow-black/10 placeholder:text-white/30 focus-visible:border-apex-orange/60 focus-visible:ring-apex-orange/20";

/** Stays mounted while closed, so a half-filled batch is not lost. */
export function BatchCashoutDialog({
  open,
  onOpenChange,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void | Promise<void>;
}) {
  const [lines, setLines] = useState<CashoutLine[]>(() => [createEmptyLine()]);
  const [submitting, setSubmitting] = useState(false);

  const addLine = () => {
    setLines((prev) => [...prev, createEmptyLine()]);
  };

  const removeLine = (id: string) => {
    setLines((prev) => (prev.length > 1 ? prev.filter((line) => line.id !== id) : prev));
  };

  const updateLine = (id: string, field: keyof CashoutLine, value: string) => {
    setLines((prev) =>
      prev.map((line) => (line.id === id ? { ...line, [field]: value } : line)),
    );
  };

  const grandTotal = lines.reduce((sum, line) => sum + (Number(line.amount) || 0), 0);

  const handleSubmit = async () => {
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line.amount || Number(line.amount) <= 0) {
        toast.error(`Line #${i + 1}: Valid cashout amount is required`);
        return;
      }
      if (!line.reason.trim()) {
        toast.error(`Line #${i + 1}: Reason for expense is required`);
        return;
      }
    }

    const payload: createCashout[] = lines.map((line) => ({
      amount: Number(line.amount),
      reason: line.reason.trim(),
    }));

    try {
      await createBatchCashouts(payload, setSubmitting);
      await onSuccess();
      setLines([createEmptyLine()]);
      onOpenChange(false);
    } catch {
      // Handled in action
    }
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      icon={Wallet}
      tint="pink"
      title="Add cashout"
      description="Record one cash withdrawal, or several at once."
      className="sm:max-w-3xl"
      footer={
        <>
          <div>
            <p className="text-xs font-semibold text-sky-200">
              Total to record · {lines.length} {lines.length === 1 ? "line" : "lines"}
            </p>
            <p className="font-display text-lg font-bold tabular-nums text-emerald-300">{formatCurrency(grandTotal)}</p>
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="outline" disabled={submitting} onClick={() => onOpenChange(false)}>
              Close
            </Button>
            <Button type="button" disabled={submitting} onClick={handleSubmit} className="gap-2">
              <Wallet className="size-4" />
              {submitting ? "Recording..." : `Record ${lines.length} ${lines.length === 1 ? "cashout" : "cashouts"}`}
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
                "rounded-2xl border border-t-4 border-[rgb(var(--tint)/0.65)] bg-[var(--base-main)] p-4 sm:p-5",
                `tint-${LINE_TINTS[index % LINE_TINTS.length]}`,
              )}
            >
              <div className="mb-4 flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <LineNumber index={index} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white/90">
                      Cashout line {index + 1}
                    </p>
                    <p className="mt-0.5 text-xs text-sky-200">
                      Enter the amount and its business reason
                    </p>
                  </div>
                </div>
                {lines.length > 1 ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    onClick={() => removeLine(line.id)}
                    className="shrink-0 border-red-400/20 bg-red-500/4 text-red-300 hover:border-red-400/40 hover:bg-red-500/10 hover:text-red-200"
                    title="Remove line"
                    aria-label={`Remove cashout line ${index + 1}`}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                ) : null}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)]">
                <div className="space-y-2">
                  <label className={fieldLabelClass} htmlFor={`cashout-amount-${line.id}`}>
                    Amount <span className="text-apex-orange-light">*</span>
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center border-r border-white/8 px-3 text-xs font-bold text-sky-200">
                      ETB
                    </span>
                    <Input
                      id={`cashout-amount-${line.id}`}
                      type="number"
                      placeholder="0.00"
                      value={line.amount}
                      onChange={(e) => updateLine(line.id, "amount", e.target.value)}
                      className={cn(fieldControlClass, "pl-14 font-display text-base font-semibold tabular-nums")}
                    />
                  </div>
                </div>

                <div className="space-y-2.5">
                  <label className={fieldLabelClass} htmlFor={`cashout-reason-${line.id}`}>
                    Reason / description <span className="text-apex-orange-light">*</span>
                  </label>
                  <div className="rounded-2xl border border-white/8 bg-[var(--base-panel)]/45 p-2 transition-colors focus-within:border-apex-orange/35 focus-within:bg-[var(--base-panel)]/70">
                    <Textarea
                      id={`cashout-reason-${line.id}`}
                      placeholder="Describe why this cash was withdrawn and what it was used for..."
                      value={line.reason}
                      onChange={(e) => updateLine(line.id, "reason", e.target.value)}
                      rows={4}
                      className="min-h-32 resize-y rounded-xl border-transparent bg-white/[0.035] px-4 py-3.5 text-sm leading-6 text-white shadow-none placeholder:text-white/35 focus-visible:border-apex-orange/45 focus-visible:bg-white/5 focus-visible:ring-2 focus-visible:ring-apex-orange/15"
                    />
                    <p className="px-2 pt-2 text-[11px] leading-4 text-sky-200">
                      Add enough detail to make this expense easy to identify later.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        <AddLineBar label="Add another cashout" onClick={addLine} />
    </FormDialog>
  );
}
