"use client";

import { useState } from "react";
import { Trash2, Layers, CalendarDays, Banknote, Pill } from "lucide-react";
import { cn } from "@/lib/utils";
import { format, parseISO } from "date-fns";
import { toast } from "sonner";

import { CloudinaryImageUploader } from "@/components/customFormField";
import { AddLineBar, LineNumber } from "@/components/manager/kit";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Combobox } from "@/components/ui/combobox";
import { MEDICINE_UNIT_OPTIONS, unitLabel } from "@/lib/medicineUnits";
import { PackSellingPanel } from "@/components/manager/PackSellingPanel";
import { CriticalLevelPanel } from "@/components/manager/CriticalLevelPanel";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { DOSAGE_OPTIONS, DRUG_CATEGORIES } from "@/constants";
import { createBatchMedicines, type addMedicine, type SupplierData } from "@/lib/actions";
import { formatCurrency } from "@/lib/format";

const LINE_TINTS = ["violet", "cyan", "pink", "emerald", "amber", "sky"] as const;

type MedicineLine = {
  id: string;
  name: string;
  category: string;
  dosage: string;
  supplier_id: string;
  price: string;
  cost: string;
  quantity: string;
  unit: string;
  split: boolean;
  pack_size: string;
  loose_unit: string;
  loose_price: string;
  critical_amount: string;
  critical_unit: string;
  paid_amount: string;
  paid_touched: boolean;
  batch_number: string;
  expiry_date: string;
  description: string;
  image_url: string;
};

const createEmptyLine = (): MedicineLine => ({
  id: Math.random().toString(36).substring(2, 9),
  name: "",
  category: "",
  dosage: "",
  supplier_id: "",
  price: "",
  cost: "",
  quantity: "",
  unit: "piece",
  split: false,
  pack_size: "",
  loose_unit: "tablet",
  loose_price: "",
  critical_amount: "",
  critical_unit: "",
  paid_amount: "",
  paid_touched: false,
  batch_number: "",
  expiry_date: "",
  description: "",
  image_url: "",
});

/** One titled row of three fields. */
function FormGroup({
  icon: Icon,
  title,
  tone,
  gridClassName,
  children,
}: {
  icon: typeof Pill;
  title: string;
  tone: string;
  gridClassName?: string;
  children: React.ReactNode;
}) {
  return (
    <fieldset className="rounded-2xl border border-white/10 bg-[var(--base-panel)]/35 p-3.5 transition-colors focus-within:border-fuchsia-300/40">
      <legend className="sr-only">{title}</legend>
      <p aria-hidden className={cn("mb-2.5 flex items-center gap-2 text-[0.66rem] font-bold uppercase tracking-[0.18em]", tone)}>
        <Icon className="size-3.5" />
        {title}
      </p>
      <div className={cn("grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3", gridClassName)}>{children}</div>
    </fieldset>
  );
}

/** Stays mounted while closed, so a half-filled batch is not lost. */
export function BatchMedicineDialog({
  open,
  onOpenChange,
  suppliers,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  suppliers: SupplierData[];
  onSuccess: () => void | Promise<void>;
}) {
  const [lines, setLines] = useState<MedicineLine[]>(() => [createEmptyLine()]);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingIds, setUploadingIds] = useState<string[]>([]);
  const uploading = uploadingIds.length > 0;

  const setLineUploading = (id: string, busy: boolean) =>
    setUploadingIds((prev) => (busy ? [...prev.filter((x) => x !== id), id] : prev.filter((x) => x !== id)));

  const requestOpen = (next: boolean) => {
    if (!next && uploading) {
      toast.info("Wait for the image to finish uploading");
      return;
    }
    onOpenChange(next);
  };

  const addLine = () => {
    setLines((prev) => [...prev, createEmptyLine()]);
  };

  const removeLine = (id: string) => {
    setLines((prev) => (prev.length > 1 ? prev.filter((line) => line.id !== id) : prev));
  };

  const patchLine = (id: string, patch: Partial<MedicineLine>) => {
    setLines((prev) => prev.map((line) => (line.id === id ? { ...line, ...patch } : line)));
  };

  const updateLine = (id: string, field: keyof MedicineLine, value: string) => {
    setLines((prev) =>
      prev.map((line) => (line.id === id ? { ...line, [field]: value } : line)),
    );
  };

  // Paid amount follows quantity x cost until the manager edits it; anything lower means credit.
  const lineTotal = (line: MedicineLine) => (Number(line.cost) || 0) * (Number(line.quantity) || 0);
  const linePaid = (line: MedicineLine) =>
    line.paid_touched ? Number(line.paid_amount) || 0 : lineTotal(line);
  const totalCredit = lines.reduce((sum, line) => sum + Math.max(0, lineTotal(line) - linePaid(line)), 0);

  const updatePaid = (id: string, value: string) => {
    setLines((prev) =>
      prev.map((line) => (line.id === id ? { ...line, paid_amount: value, paid_touched: true } : line)),
    );
  };

  const totalUnits = lines.reduce((sum, line) => sum + (Number(line.quantity) || 0), 0);
  const totalCost = lines.reduce(
    (sum, line) => sum + (Number(line.cost) || 0) * (Number(line.quantity) || 0),
    0,
  );

  const handleSubmit = async () => {
    if (uploading) {
      toast.info("Wait for the image to finish uploading");
      return;
    }
    // Validate each line
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line.name.trim()) {
        toast.error(`Line #${i + 1}: Medicine name is required`);
        return;
      }
      if (!line.category) {
        toast.error(`Line #${i + 1} (${line.name || "Item"}): Please select a category`);
        return;
      }
      if (!line.supplier_id) {
        toast.error(`Line #${i + 1} (${line.name || "Item"}): Please select a supplier`);
        return;
      }
      if (!line.price || Number(line.price) <= 0) {
        toast.error(`Line #${i + 1} (${line.name}): Valid sale price is required`);
        return;
      }
      if (!line.quantity || Number(line.quantity) <= 0) {
        toast.error(`Line #${i + 1} (${line.name}): Valid quantity is required`);
        return;
      }
      if (!line.batch_number.trim()) {
        toast.error(`Line #${i + 1} (${line.name}): Batch number is required`);
        return;
      }
      if (line.split && !(Math.floor(Number(line.pack_size)) >= 2)) {
        toast.error(`Line #${i + 1} (${line.name}): Enter how many loose units one pack holds (2 or more)`);
        return;
      }
      if (linePaid(line) < 0 || linePaid(line) - lineTotal(line) > 0.005) {
        toast.error(`Line #${i + 1} (${line.name}): Paid amount cannot be more than the total cost`);
        return;
      }
    }

    const payload: addMedicine[] = lines.map((line) => ({
      name: line.name.trim(),
      category: line.category,
      dosage: line.dosage,
      supplier_id: line.supplier_id,
      price: Number(line.price),
      cost: Number(line.cost) || 0,
      quantity: Number(line.quantity),
      unit: line.unit || "piece",
      pack_size: line.split ? Math.floor(Number(line.pack_size)) : 1,
      loose_unit: line.split ? line.loose_unit || "tablet" : "",
      loose_price: line.split && line.loose_price !== "" ? Number(line.loose_price) : null,
      critical_amount: line.critical_amount !== "" ? Math.max(0, Math.floor(Number(line.critical_amount))) : null,
      critical_unit: line.critical_unit || line.unit || "piece",
      paid_amount: Math.round(linePaid(line) * 100) / 100,
      batch_number: line.batch_number.trim(),
      expiry_date: line.expiry_date || null,
      description: line.description.trim() || "Batch registered medicine",
      image_url: line.image_url.trim(),
    }));

    const savedIds: string[] = [];
    try {
      await createBatchMedicines(payload, setSubmitting, (index) => savedIds.push(lines[index].id));
      // Clear before refreshing: the refresh is slow and the form must not reopen with saved data.
      setLines([createEmptyLine()]);
      onOpenChange(false);
    } catch {
      // Handled in action. Keep only the lines that were not saved, so a retry adds no duplicates.
      if (!savedIds.length) return;
      setLines((prev) => prev.filter((line) => !savedIds.includes(line.id)));
    }
    await onSuccess();
  };

  return (
    <Dialog open={open} onOpenChange={requestOpen}>
      <DialogContent
        onInteractOutside={(event) => event.preventDefault()}
        className="flex max-h-[92vh] min-w-0 flex-col gap-0 overflow-hidden bg-none bg-[var(--base-panel)] p-0 text-white sm:max-w-5xl"
      >
        <DialogHeader className="border-b border-[var(--base-edge)] bg-[var(--base-header)] px-5 py-4 pr-14 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="tint-icon tint-emerald flex size-11 shrink-0 items-center justify-center rounded-2xl">
              <Layers className="h-5 w-5" />
            </span>
            <div>
              <DialogTitle className="font-display text-xl font-extrabold text-white">Add medicine</DialogTitle>
              <DialogDescription className="text-sm font-medium text-cyan-200">
                Register one stock line, or several at once.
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
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <LineNumber index={index} />
                    <div className="min-w-0">
                      <p className={cn("truncate font-display text-base font-bold", line.name.trim() ? "text-white" : "text-white/40")}>
                        {line.name.trim() || "New medicine"}
                      </p>
                      <p className="truncate text-xs text-white/50">
                        {DRUG_CATEGORIES.find((cat) => cat.value === line.category)?.name ?? "No category yet"}
                      </p>
                    </div>
                  </div>
                  <div className="ml-auto flex flex-wrap items-center gap-2 text-xs font-bold tabular-nums">
                    {Number(line.price) > 0 && Number(line.cost) > 0 ? (
                      <span
                        className={cn(
                          "rounded-full border px-2.5 py-1",
                          Number(line.price) >= Number(line.cost)
                            ? "border-emerald-300/35 bg-emerald-400/12 text-emerald-100"
                            : "border-rose-300/40 bg-rose-400/15 text-rose-100",
                        )}
                      >
                        Margin {formatCurrency(Number(line.price) - Number(line.cost))}
                      </span>
                    ) : null}
                    {lineTotal(line) > 0 ? (
                      <span className="rounded-full border border-white/15 bg-white/8 px-2.5 py-1 text-white/85">
                        Total {formatCurrency(lineTotal(line))}
                      </span>
                    ) : null}
                  </div>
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

                <div className="space-y-3">
                <FormGroup icon={Pill} title="Product" tone="text-violet-200" gridClassName="lg:grid-cols-6">
                  <div className="min-w-0 space-y-1 sm:col-span-2 lg:col-span-4">
                    <label className="text-[11px] font-semibold text-white/70">Medicine Name</label>
                    <Input
                      placeholder="e.g. Amoxicillin + Clavulanic Acid 625mg"
                      value={line.name}
                      title={line.name || undefined}
                      onChange={(e) => updateLine(line.id, "name", e.target.value)}
                      className="h-11 border-white/14 bg-white/6 text-base font-semibold placeholder:font-normal"
                    />
                  </div>
                  <div className="min-w-0 space-y-1 sm:col-span-2 lg:col-span-2">
                    <label className="text-[11px] font-semibold text-white/70">Dosage</label>
                    <Combobox
                      value={line.dosage}
                      onChange={(val) => updateLine(line.id, "dosage", val)}
                      options={DOSAGE_OPTIONS}
                      placeholder="Select dosage"
                      searchPlaceholder="Search dosage..."
                      fullLabels
                      className="h-11 border-white/10 bg-white/4 text-sm"
                    />
                  </div>

                  <div className="min-w-0 space-y-1 lg:col-span-3">
                    <label className="text-[11px] font-semibold text-white/70">Category</label>
                    <Combobox
                      value={line.category}
                      onChange={(val) => updateLine(line.id, "category", val)}
                      options={DRUG_CATEGORIES.map((cat) => ({ label: cat.name, value: cat.value }))}
                      placeholder="Select category"
                      fullLabels
                      className="h-10 border-white/10 bg-white/4 text-sm"
                    />
                  </div>

                  <div className="min-w-0 space-y-1 lg:col-span-3">
                    <label className="text-[11px] font-semibold text-white/70">Supplier</label>
                    <Combobox
                      value={line.supplier_id}
                      onChange={(val) => updateLine(line.id, "supplier_id", val)}
                      options={suppliers.map((s) => ({ label: s.supplier_name, value: s.id }))}
                      placeholder="Select supplier"
                      className="h-10 border-white/10 bg-white/4 text-sm"
                    />
                  </div>

                </FormGroup>

                <FormGroup icon={Banknote} title="Pricing & stock" tone="text-emerald-200">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-white/70">Cost Price (ETB)</label>
                    <Input
                      type="number"
                      placeholder="0.00"
                      value={line.cost}
                      onChange={(e) => updateLine(line.id, "cost", e.target.value)}
                      className="h-10 border-white/10 bg-white/4 text-sm"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-white/70">Sale Price (ETB)</label>
                    <Input
                      type="number"
                      placeholder="0.00"
                      value={line.price}
                      onChange={(e) => updateLine(line.id, "price", e.target.value)}
                      className="h-10 border-white/10 bg-white/4 text-sm"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-white/70">Quantity &amp; Unit</label>
                    <div className="grid grid-cols-[5.25rem_minmax(0,1fr)] gap-2">
                      <Input
                        type="number"
                        placeholder="0"
                        value={line.quantity}
                        onChange={(e) => updateLine(line.id, "quantity", e.target.value)}
                        className="h-10 border-white/10 bg-white/4 text-sm"
                      />
                      <Combobox
                        value={line.unit}
                        onChange={(val) => updateLine(line.id, "unit", val)}
                        options={MEDICINE_UNIT_OPTIONS}
                        fullLabels
                        placeholder="Unit"
                        searchPlaceholder="Search units..."
                        className="h-10 border-white/10 bg-white/4 text-sm"
                      />
                    </div>
                  </div>

                </FormGroup>

                <FormGroup icon={CalendarDays} title="Batch & payment" tone="text-sky-200">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-white/70">Batch Number</label>
                    <Input
                      placeholder="e.g. BATCH-2026-X"
                      value={line.batch_number}
                      onChange={(e) => updateLine(line.id, "batch_number", e.target.value)}
                      className="h-10 border-white/10 bg-white/4 text-sm"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-white/70">Expiry Date</label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          type="button"
                          variant="outline"
                          className="h-10 w-full justify-between border-white/10 bg-white/4 px-3 text-sm font-normal text-white/85 hover:bg-white/5"
                        >
                          <span>
                            {line.expiry_date
                              ? format(parseISO(line.expiry_date), "PPP")
                              : "Pick expiry date"}
                          </span>
                          <CalendarDays className="size-4 text-white/50" />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent
                        align="start"
                        className="w-auto rounded-none border-0 bg-none p-0 shadow-none ring-0"
                      >
                        <Calendar
                          mode="single"
                          selected={line.expiry_date ? parseISO(line.expiry_date) : undefined}
                          onSelect={(date) =>
                            updateLine(line.id, "expiry_date", date ? format(date, "yyyy-MM-dd") : "")
                          }
                          captionLayout="dropdown"
                        />
                      </PopoverContent>
                    </Popover>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-white/70">Paid Amount (ETB)</label>
                    <Input
                      type="number"
                      min={0}
                      max={lineTotal(line) || undefined}
                      placeholder="0.00"
                      value={line.paid_touched ? line.paid_amount : lineTotal(line) ? String(lineTotal(line)) : ""}
                      onChange={(e) => updatePaid(line.id, e.target.value)}
                      className="h-10 border-white/10 bg-white/4 text-sm"
                    />
                    {lineTotal(line) > 0 ? (
                      linePaid(line) - lineTotal(line) > 0.005 ? (
                        <p className="text-[11px] font-bold text-rose-300">Cannot exceed {formatCurrency(lineTotal(line))}</p>
                      ) : lineTotal(line) - linePaid(line) > 0.005 ? (
                        <p className="text-[11px] font-bold text-rose-200">
                          On credit · {formatCurrency(lineTotal(line) - linePaid(line))} due
                        </p>
                      ) : (
                        <p className="text-[11px] font-bold text-emerald-300">Fully paid</p>
                      )
                    ) : null}
                  </div>
                </FormGroup>
                </div>

                <div className="mt-3">
                  <PackSellingPanel
                    enabled={line.split}
                    onEnabledChange={(on) =>
                      patchLine(line.id, {
                        split: on,
                        pack_size: on && !line.pack_size ? "10" : line.pack_size,
                        loose_unit: line.loose_unit || "tablet",
                      })
                    }
                    packSize={line.pack_size}
                    onPackSizeChange={(v) => patchLine(line.id, { pack_size: v })}
                    looseUnit={line.loose_unit}
                    onLooseUnitChange={(v) => patchLine(line.id, { loose_unit: v })}
                    loosePrice={line.loose_price}
                    onLoosePriceChange={(v) => patchLine(line.id, { loose_price: v })}
                    packLabel={unitLabel(line.unit).toLowerCase()}
                    salePrice={Number(line.price) || 0}
                    cost={Number(line.cost) || 0}
                    disabled={submitting}
                  />
                </div>

                <div className="mt-3">
                  <CriticalLevelPanel
                    amount={line.critical_amount}
                    onAmountChange={(v) => patchLine(line.id, { critical_amount: v })}
                    unit={line.critical_unit || line.unit || "piece"}
                    onUnitChange={(v) => patchLine(line.id, { critical_unit: v })}
                    disabled={submitting}
                  />
                </div>

                <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,0.8fr)]">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-white/70">Description</label>
                    <Textarea
                      value={line.description}
                      onChange={(e) => updateLine(line.id, "description", e.target.value)}
                      placeholder="Enter a description for this medicine..."
                      className="h-54 min-h-54 resize-none rounded-2xl border-white/10 bg-white/4 text-sm"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[11px] font-semibold text-white/70">Medicine image</label>
                    <CloudinaryImageUploader
                      id={`medicine-image-${line.id}`}
                      value={line.image_url}
                      placeholder="Upload or take a medicine photo"
                      disabled={submitting}
                      onChange={(url) => updateLine(line.id, "image_url", url)}
                      onUploadingChange={(busy) => setLineUploading(line.id, busy)}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <AddLineBar label="Add another line" onClick={addLine} />
        </div>

        <footer className="flex flex-col items-center justify-between gap-3 border-t border-[var(--base-edge)] bg-[var(--base-main)] px-5 py-3.5 sm:flex-row sm:px-6">
          <div className="flex flex-wrap items-center gap-4 text-sm text-sky-200">
            <div>
              Lines: <span className="font-bold text-white">{lines.length}</span>
            </div>
            <div>
              Units: <span className="font-bold text-white">{totalUnits}</span>
            </div>
            <div>
              Estimated Cost: <span className="font-bold text-apex-orange-light">{formatCurrency(totalCost)}</span>
              {totalCredit > 0.005 ? (
                <span className="ml-3 font-bold text-rose-200">Credit due: {formatCurrency(totalCredit)}</span>
              ) : null}
            </div>
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="outline" disabled={submitting || uploading} onClick={() => requestOpen(false)}>
              Close
            </Button>
            <Button
              type="button"
              disabled={submitting || uploading}
              onClick={handleSubmit}
              className="min-w-52 gap-2"
            >
              {submitting ? "Registering..." : uploading ? "Uploading image..." : `Register All ${lines.length} Lines`}
            </Button>
          </div>
        </footer>
      </DialogContent>
    </Dialog>
  );
}
