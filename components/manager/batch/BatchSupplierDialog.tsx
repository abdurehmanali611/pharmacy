"use client";

import { useState } from "react";
import { Trash2, Users2 } from "lucide-react";
import { toast } from "sonner";

import { PhoneInput } from "@/components/phone-input";
import { AddLineBar, LineNumber } from "@/components/manager/kit";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { createBatchSuppliers, type createSupplier } from "@/lib/actions";

const LINE_TINTS = ["violet", "cyan", "pink", "emerald", "amber", "sky"] as const;

type SupplierLine = {
  id: string;
  supplier_name: string;
  supplier_phone: string;
  supplier_email: string;
};

const createEmptyLine = (): SupplierLine => ({
  id: Math.random().toString(36).substring(2, 9),
  supplier_name: "",
  supplier_phone: "",
  supplier_email: "",
});

const fieldLabelClass = "text-[0.65rem] font-bold uppercase tracking-[0.14em] text-cyan-200";
const fieldControlClass = "h-10 border-white/10 bg-white/[0.04] text-sm";
const phoneFieldClass =
  "h-10 [&_input]:h-10 [&_input]:rounded-e-lg [&_input]:border-white/10 [&_input]:bg-white/[0.04] [&_input]:text-sm [&_input]:text-white [&_input]:placeholder:text-white/35 [&_button]:h-10 [&_button]:rounded-s-lg [&_button]:border-white/10 [&_button]:bg-white/[0.04] [&_button]:text-white";

/** Stays mounted while closed, so a half-filled batch is not lost. */
export function BatchSupplierDialog({
  open,
  onOpenChange,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void | Promise<void>;
}) {
  const [lines, setLines] = useState<SupplierLine[]>(() => [createEmptyLine()]);
  const [submitting, setSubmitting] = useState(false);

  const addLine = () => {
    setLines((prev) => [...prev, createEmptyLine()]);
  };

  const removeLine = (id: string) => {
    setLines((prev) => (prev.length > 1 ? prev.filter((line) => line.id !== id) : prev));
  };

  const updateLine = (id: string, field: keyof SupplierLine, value: string) => {
    setLines((prev) =>
      prev.map((line) => (line.id === id ? { ...line, [field]: value } : line)),
    );
  };

  const handleSubmit = async () => {
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line.supplier_name.trim()) {
        toast.error(`Line #${i + 1}: Supplier name is required`);
        return;
      }
      if (!line.supplier_phone.trim()) {
        toast.error(`Line #${i + 1} (${line.supplier_name}): Supplier phone is required`);
        return;
      }
    }

    const payload: createSupplier[] = lines.map((line) => ({
      supplier_name: line.supplier_name.trim(),
      supplier_phone: line.supplier_phone.trim(),
      supplier_email: line.supplier_email.trim() || undefined,
    }));

    try {
      await createBatchSuppliers(payload, setSubmitting);
      await onSuccess();
      setLines([createEmptyLine()]);
      onOpenChange(false);
    } catch {
      // Handled in action
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        onInteractOutside={(event) => event.preventDefault()}
        className="flex max-h-[92vh] min-w-0 flex-col gap-0 overflow-hidden bg-none bg-[var(--base-panel)] p-0 text-white sm:max-w-4xl"
      >
        <DialogHeader className="border-b border-[var(--base-edge)] bg-[var(--base-header)] px-5 py-4 pr-14 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="tint-icon tint-teal flex size-11 shrink-0 items-center justify-center rounded-2xl">
              <Users2 className="h-5 w-5" />
            </span>
            <div>
              <DialogTitle className="font-display text-xl font-extrabold text-white">Add supplier</DialogTitle>
              <DialogDescription className="text-sm font-medium text-cyan-200">
                Register one supplier, or several at once.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6">
          <div className="space-y-3">
            {lines.map((line, index) => (
              <div
                key={line.id}
                className={`relative rounded-2xl border border-t-4 border-[rgb(var(--tint)/0.65)] bg-[var(--base-main)] p-4 sm:p-5 tint-${LINE_TINTS[index % LINE_TINTS.length]}`}
              >
                <div className="mb-3 flex items-center justify-between">
                  <span className="flex items-center gap-2.5 text-xs font-bold uppercase tracking-[0.16em] text-white/85"><LineNumber index={index} />Vendor Line</span>
                  {lines.length > 1 ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => removeLine(line.id)}
                      className="text-red-400 hover:bg-red-500/10 hover:text-red-300"
                      title="Remove line"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  ) : null}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="space-y-1">
                    <label className={fieldLabelClass}>Supplier Name *</label>
                    <Input
                      placeholder="e.g. MedTech Pharmaceuticals"
                      value={line.supplier_name}
                      onChange={(e) => updateLine(line.id, "supplier_name", e.target.value)}
                      className={fieldControlClass}
                    />
                  </div>

                  <div className="space-y-1">
                    <label className={fieldLabelClass}>Phone *</label>
                    <PhoneInput
                      defaultCountry="ET"
                      international
                      placeholder="e.g. +251 91 234 5678"
                      value={line.supplier_phone}
                      onChange={(value) => updateLine(line.id, "supplier_phone", value ?? "")}
                      className={phoneFieldClass}
                    />
                  </div>

                  <div className="space-y-1">
                    <label className={fieldLabelClass}>Email (Optional)</label>
                    <Input
                      type="email"
                      placeholder="orders@medtech.com"
                      value={line.supplier_email}
                      onChange={(e) => updateLine(line.id, "supplier_email", e.target.value)}
                      className={fieldControlClass}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <AddLineBar label="Add another line" onClick={addLine} />
        </div>

        <footer className="flex flex-col items-center justify-between gap-3 border-t border-[var(--base-edge)] bg-[var(--base-main)] px-5 py-3.5 sm:flex-row sm:px-6">
          <p className="text-sm text-sky-200">
            Total vendors: <span className="font-bold text-white">{lines.length}</span>
          </p>
          <div className="flex gap-2">
            <Button type="button" variant="outline" disabled={submitting} onClick={() => onOpenChange(false)}>
              Close
            </Button>
            <Button
              type="button"
              disabled={submitting}
              onClick={handleSubmit}
              className="min-w-52 gap-2"
            >
              {submitting ? "Registering..." : `Register All ${lines.length} Vendors`}
            </Button>
          </div>
        </footer>
      </DialogContent>
    </Dialog>
  );
}
