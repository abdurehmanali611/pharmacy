"use client";

import { useEffect, useState } from "react";
import { ArrowRight, PackageOpen, Store, Warehouse } from "lucide-react";

import { QuantityStepper } from "@/components/pharmacist/QuantityStepper";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { stockOutMedicines, type MedicineData } from "@/lib/actions";
import { packName, plural, readyPacks, storePacks } from "@/lib/packSelling";
import { cn } from "@/lib/utils";

/** Move medicines from the store to the dispensary, which is what makes them sellable. */
export function StockOutDialog({
  medicines,
  onClose,
  onSuccess,
}: {
  /** Medicines to stock out; null keeps the dialog closed. */
  medicines: MedicineData[] | null;
  onClose: () => void;
  onSuccess: () => void | Promise<void>;
}) {
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState("");
  const list = medicines ?? [];

  // One medicine starts at 1; a longer list starts empty so nothing moves by accident.
  useEffect(() => {
    if (!medicines) return;
    setNote("");
    setQuantities(Object.fromEntries(medicines.map((m) => [String(m.id), medicines.length === 1 ? 1 : 0])));
  }, [medicines]);

  const chosen = list
    .map((m) => ({ medicine_id: Number(m.id), quantity: Math.min(quantities[String(m.id)] ?? 0, storePacks(m)) }))
    .filter((item) => item.quantity > 0);

  const submit = async () => {
    if (!chosen.length) return;
    const result = await stockOutMedicines(chosen, setSaving, note.trim());
    if (result) {
      onClose();
      await onSuccess();
    }
  };

  return (
    <Dialog
      open={medicines !== null}
      onOpenChange={(open) => {
        if (!open && !saving) onClose();
      }}
    >
      <DialogContent className="flex max-h-[90vh] flex-col gap-0 overflow-hidden p-0 text-white sm:max-w-xl">
        <DialogHeader className="border-b border-white/10 bg-[linear-gradient(135deg,rgba(16,185,129,0.2),rgba(34,211,238,0.1)_55%,transparent)] px-5 py-4 pr-14 text-left">
          <div className="flex items-center gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl border border-emerald-300/40 bg-emerald-400/15 text-emerald-100">
              <PackageOpen className="size-5" />
            </span>
            <div>
              <DialogTitle className="font-display text-xl font-bold text-white">Stock out</DialogTitle>
              <DialogDescription className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-white/65">
                <Warehouse className="size-3.5" /> Store
                <ArrowRight className="size-3.5 text-emerald-300" />
                <Store className="size-3.5" /> Ready to sell
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto px-5 py-4">
          {list.length > 1 ? (
            <div className="flex justify-end">
              <button
                type="button"
                disabled={saving}
                className="text-xs font-bold text-emerald-200 underline-offset-4 hover:underline"
                onClick={() => setQuantities(Object.fromEntries(list.map((m) => [String(m.id), storePacks(m)])))}
              >
                Fill everything in the store
              </button>
            </div>
          ) : null}
          {list.map((medicine) => {
            const id = String(medicine.id);
            const store = storePacks(medicine);
            const ready = readyPacks(medicine);
            const amount = Math.min(quantities[id] ?? 0, store);
            const unit = packName(medicine);
            return (
              <div
                key={id}
                className={cn(
                  "rounded-2xl border p-3 transition-colors",
                  amount > 0 ? "border-emerald-300/45 bg-emerald-400/8" : "border-white/10 bg-white/4",
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-white">{medicine.name}</p>
                    <p className="mt-0.5 truncate text-xs text-white/55">Batch {medicine.batch_number || "—"}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <QuantityStepper
                      label={`${medicine.name} stock out`}
                      min={0}
                      max={store}
                      value={amount}
                      disabled={saving}
                      onChange={(next) => setQuantities((prev) => ({ ...prev, [id]: next }))}
                    />
                    <button
                      type="button"
                      disabled={saving}
                      className="rounded-lg border border-white/14 px-2.5 py-1.5 text-xs font-bold text-white/75 transition hover:bg-white/10"
                      onClick={() => setQuantities((prev) => ({ ...prev, [id]: store }))}
                    >
                      All
                    </button>
                  </div>
                </div>
                <div className="mt-2.5 flex items-center gap-2 text-xs tabular-nums">
                  <span className="rounded-full border border-white/12 bg-white/6 px-2.5 py-1 text-white/70">
                    Store {store} → <b className="text-white">{store - amount}</b>
                  </span>
                  <span className="rounded-full border border-emerald-300/30 bg-emerald-400/12 px-2.5 py-1 text-emerald-100">
                    Ready {ready} → <b>{ready + amount}</b> {plural(unit, ready + amount)}
                  </span>
                </div>
              </div>
            );
          })}
          <Input
            value={note}
            maxLength={500}
            disabled={saving}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Note (optional), e.g. morning shelf refill"
            aria-label="Stock out note"
            className="h-10 border-white/14 bg-[var(--base-main)] text-white"
          />
        </div>

        <DialogFooter className="mx-0 mb-0 border-t border-white/10 px-5 py-3.5">
          <Button type="button" variant="outline" disabled={saving} onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            className="gap-1.5 bg-none bg-emerald-500 text-[#06231a] hover:bg-emerald-400"
            disabled={saving || !chosen.length}
            onClick={() => void submit()}
          >
            <PackageOpen className="size-4" />
            {saving ? "Saving…" : `Stock out${chosen.length ? ` (${chosen.length})` : ""}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
