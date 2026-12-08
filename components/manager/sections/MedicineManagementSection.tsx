"use client";

import { useEffect, useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import type { UseFormReturn } from "react-hook-form";
import { Controller } from "react-hook-form";
import { toast } from "sonner";
import { PackageX, Pencil, Pill, Plus, X } from "lucide-react";
import type { z } from "zod";

import CustomFormField, { formFieldTypes } from "@/components/customFormField";
import { ConfirmDeleteButton } from "@/components/manager/ConfirmDeleteButton";
import { DateFilterPicker } from "@/components/manager/DateFilterPicker";
import { EmptyState, ListToolbar, SectionTitle, tableHeadClass } from "@/components/manager/kit";
import { ExportMenu } from "@/components/manager/ExportMenu";
import { BatchMedicineDialog } from "@/components/manager/batch/BatchMedicineDialog";
import {
  workspaceInnerPanelClass,
  workspacePanelClass,
} from "@/components/manager/workspace";
import { StockLossDialog } from "@/components/manager/StockLossDialog";
import { MedicineCell, MedicineSheet } from "@/components/manager/report/CreditMedicine";
import { TablePagination } from "@/components/manager/TablePagination";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import { Combobox } from "@/components/ui/combobox";
import { MEDICINE_UNIT_OPTIONS, quantityWithUnit, unitLabel } from "@/lib/medicineUnits";
import { PackSellingPanel } from "@/components/manager/PackSellingPanel";
import { CriticalLevelPanel } from "@/components/manager/CriticalLevelPanel";
import { criticalText, isCritical, isSplittable, LOOSE_UNIT_OPTIONS, readyPacks, stockStatus, stockText, storePacks } from "@/lib/packSelling";
import { DOSAGE_OPTIONS, DRUG_CATEGORIES } from "@/constants";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import { addMedicine } from "@/lib/validations";
import type { MedicineData, SupplierData } from "@/lib/actions";

const medicineEditControlClass =
  "h-11 rounded-lg border-white/14 bg-[var(--base-main)] text-white placeholder:text-white/35 shadow-none focus-visible:border-teal-400/60 focus-visible:ring-teal-400/20";
const medicineEditLabelClass = "text-xs font-semibold text-white/65";
const medicineEditTextareaClass =
  "h-[13.5rem] min-h-[13.5rem] resize-none rounded-lg border-white/14 bg-[var(--base-main)] text-sm text-white placeholder:text-white/35 shadow-none focus-visible:border-teal-400/60 focus-visible:ring-teal-400/20";

function getExpiryLevel(expiryDate?: string | null) {
  if (!expiryDate) return "none";
  const date = parseISO(expiryDate);
  if (Number.isNaN(date.getTime())) return "none";
  const today = new Date();
  const endOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59, 999);
  if (date.getTime() < endOfToday.getTime()) return "expired";
  const in30Days = new Date(endOfToday.getTime() + 30 * 24 * 60 * 60 * 1000);
  if (date.getTime() <= in30Days.getTime()) return "soon";
  return "ok";
}

function PaidSummary({ received, cost, paid }: { received: number; cost: number; paid: number }) {
  const total = Math.max(0, received) * cost;
  const over = paid - total > 0.005;
  const due = Math.max(0, total - paid);
  return (
    <div className="space-y-1.5 text-sm">
      <p className="text-white/70">
        Total cost <span className="font-bold text-white">{formatCurrency(total)}</span>
        <span className="text-white/45"> ({Math.max(0, received)} received × {formatCurrency(cost)})</span>
      </p>
      {over ? (
        <p className="font-bold text-rose-300">Paid amount cannot be more than the total cost.</p>
      ) : due > 0.005 ? (
        <p className="font-bold text-rose-200">On credit · {formatCurrency(due)} still to pay</p>
      ) : (
        <p className="font-bold text-emerald-300">Fully paid</p>
      )}
    </div>
  );
}

// Supplier and expiry drop out on narrow screens; the detail sheet keeps them.
const MEDICINE_COLUMNS = [
  ["Medicine", "w-[40%] max-md:w-auto"],
  ["Supplier", "hidden lg:table-cell"],
  ["Price & payment", "max-sm:w-[28%]"],
  ["Expiry", "hidden md:table-cell"],
  ["Actions", "w-[7.25rem] text-right"],
] as const;

/** Packs in the store and ready to sell, shown under the medicine's name. */
function StockPills({ item }: { item: MedicineData }) {
  const status = stockStatus(item);
  const pill = "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[0.68rem] font-bold tabular-nums";
  if (status === "out") {
    return <span className={cn(pill, "border-rose-400/60 bg-rose-500/20 text-rose-200")}>Out of stock</span>;
  }
  return (
    <span className="flex flex-wrap items-center gap-1">
      <span className={cn(pill, "border-cyan-300/50 bg-cyan-400/15 text-cyan-200")}>
        {isSplittable(item) ? stockText(item) : quantityWithUnit(item.quantity, item.unit)}
      </span>
      <span className={cn(pill, "border-violet-300/50 bg-violet-400/15 text-violet-200")}>Store {storePacks(item)}</span>
      <span className={cn(pill, "border-emerald-300/50 bg-emerald-400/15 text-emerald-200")}>Ready {readyPacks(item)}</span>
      {status === "critical" ? (
        <span className={cn(pill, "border-amber-300/60 bg-amber-400/20 text-amber-200")}>Critical</span>
      ) : null}
    </span>
  );
}

export function MedicineManagementSection({
  form,
  loading,
  medicineToEdit,
  medicines,
  medicineCount,
  medicinePage,
  medicineSearch,
  medicineCreatedDate,
  suppliers,
  exportMedicines,
  onSearchChange,
  onCreatedDateChange,
  onSubmit,
  onRefresh,
  onCancelEdit,
  onDelete,
  onEdit,
  onPageChange,
}: {
  form: UseFormReturn<z.infer<typeof addMedicine>>;
  loading: boolean;
  medicineToEdit: MedicineData | null;
  medicines: MedicineData[];
  medicineCount: number;
  medicinePage: number;
  medicineSearch: string;
  medicineCreatedDate: string;
  suppliers: SupplierData[];
  /** Every medicine (not just this page), used for the Excel export. */
  exportMedicines?: MedicineData[];
  onSearchChange: (value: string) => void;
  onCreatedDateChange: (value: string) => void;
  onSubmit: (data: z.infer<typeof addMedicine>) => void | Promise<void>;
  onRefresh: () => void | Promise<void>;
  onCancelEdit: () => void;
  onDelete: (id: string) => void | Promise<void>;
  onEdit: (medicine: MedicineData) => void;
  onPageChange: (page: number) => void;
}) {
  const pageSize = 10;

  // Selection is keyed by id and keeps the medicine, so batch actions work across pages.
  const [selected, setSelected] = useState<Record<string, MedicineData>>({});
  const [adding, setAdding] = useState(false);
  const [editUploading, setEditUploading] = useState(false);
  const [detail, setDetail] = useState<{ m: MedicineData; age: number } | null>(null);
  const openDetail = (m: MedicineData) =>
    setDetail({
      m,
      age: m.created_at ? Math.max(0, Math.round((Date.now() - new Date(m.created_at).getTime()) / 86_400_000)) : 0,
    });
  const [lossDialog, setLossDialog] = useState<{ items: MedicineData[] } | null>(
    null,
  );
  const selectedItems = useMemo(() => Object.values(selected), [selected]);

  // Whether the edit dialog's "sell loose" panel is switched on.
  const [splitOn, setSplitOn] = useState(false);
  useEffect(() => {
    setSplitOn(Number(medicineToEdit?.pack_size ?? 1) > 1);
  }, [medicineToEdit?.id, medicineToEdit?.pack_size]);
  const pageSelectedCount = medicines.filter((item) => selected[String(item.id)]).length;
  const allPageSelected = medicines.length > 0 && pageSelectedCount === medicines.length;

  const toggleOne = (item: MedicineData, checked: boolean) =>
    setSelected((prev) => {
      const next = { ...prev };
      if (checked) next[String(item.id)] = item;
      else delete next[String(item.id)];
      return next;
    });

  const togglePage = (checked: boolean) =>
    setSelected((prev) => {
      const next = { ...prev };
      for (const item of medicines) {
        if (checked) next[String(item.id)] = item;
        else delete next[String(item.id)];
      }
      return next;
    });

  return (
    <div className="space-y-6">

      <div className="flex flex-col gap-6">
        {medicineToEdit ? (
          <Dialog
            open
            onOpenChange={(open) => {
              if (open) return;
              if (editUploading) toast.info("Wait for the image to finish uploading");
              else onCancelEdit();
            }}
          >
            <DialogContent
              onInteractOutside={(event) => event.preventDefault()}
              className="max-h-[90vh] min-w-0 overflow-x-hidden overflow-y-auto p-0 text-white sm:max-w-5xl">
              <DialogHeader className="border-b border-white/10 px-6 py-5 pr-14">
                <div className="flex items-center gap-3">
                  <span className="tint-icon tint-emerald flex size-10 shrink-0 items-center justify-center rounded-xl">
                    <Pill className="size-5" />
                  </span>
                  <div>
                    <DialogTitle className="font-display text-xl font-bold text-white">Edit medicine</DialogTitle>
                    <DialogDescription className="mt-0.5 text-sm text-white/60">Update product, supplier and stock details.</DialogDescription>
                  </div>
                </div>
              </DialogHeader>
            <form className="grid gap-5 p-5 sm:p-6" onSubmit={form.handleSubmit((data) => {
              if (editUploading) {
                toast.info("Wait for the image to finish uploading");
                return;
              }
              return onSubmit(data);
            }, (errors) => {
              // Some fields (image, pack size...) have no visible message, so say what blocked the save.
              const first = Object.entries(errors)[0];
              toast.error(`${first?.[0]?.replace(/_/g, " ") ?? "A field"}: ${String(first?.[1]?.message ?? "is not valid")}`);
            })}>
              <section className="space-y-5">
                {/* Row 1: name + dosage. Row 2: category + supplier. Then rows of three. */}
                <div className="grid gap-3 md:grid-cols-6 md:[&>*]:col-span-2 md:[&>*:nth-child(1)]:col-span-4 md:[&>*:nth-child(3)]:col-span-3 md:[&>*:nth-child(4)]:col-span-3 [&>*]:min-w-0">
                  <div>
                    <CustomFormField
                      name="name"
                      control={form.control}
                      fieldType={formFieldTypes.INPUT}
                      label="Medicine name"
                      placeholder="Enter medicine name"
                      labelClassName={medicineEditLabelClass}
                      inputClassName={medicineEditControlClass}
                    />
                  </div>
                    <div className="min-w-0 space-y-2">
                      <label htmlFor="medicine-dosage" className={medicineEditLabelClass}>Dosage</label>
                      <Controller
                        name="dosage"
                        control={form.control}
                        render={({ field }) => (
                          <Combobox
                            id="medicine-dosage"
                            value={field.value ?? ""}
                            onChange={field.onChange}
                            options={DOSAGE_OPTIONS}
                            placeholder="Dosage"
                            searchPlaceholder="Search dosage..."
                            fullLabels
                            className={medicineEditControlClass}
                          />
                        )}
                      />
                    </div>
                  <div className="space-y-2">
                    <label htmlFor="medicine-category" className={medicineEditLabelClass}>Category</label>
                    <Controller
                      name="category"
                      control={form.control}
                      render={({ field }) => (
                        <Combobox
                          id="medicine-category"
                          value={field.value}
                          onChange={field.onChange}
                          options={DRUG_CATEGORIES.map((item) => ({ label: item.name, value: item.value }))}
                          placeholder="Select category"
                          searchPlaceholder="Search categories..."
                          fullLabels
                          className={medicineEditControlClass}
                        />
                      )}
                    />
                    {form.formState.errors.category ? (
                      <p className="text-sm text-destructive">{form.formState.errors.category.message}</p>
                    ) : null}
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="medicine-supplier" className={medicineEditLabelClass}>Supplier</label>
                    <Controller
                      name="supplier_id"
                      control={form.control}
                      render={({ field }) => (
                        <Combobox
                          id="medicine-supplier"
                          value={field.value}
                          onChange={field.onChange}
                          options={suppliers.map((supplier) => ({
                            label: supplier.supplier_name,
                            value: supplier.id,
                          }))}
                          placeholder={suppliers.length ? "Select supplier" : "Add suppliers first"}
                          searchPlaceholder="Search suppliers..."
                          disabled={!suppliers.length}
                          className={medicineEditControlClass}
                        />
                      )}
                    />
                    {form.formState.errors.supplier_id ? (
                      <p className="text-sm text-destructive">{form.formState.errors.supplier_id.message}</p>
                    ) : null}
                  </div>
                  <CustomFormField
                    name="cost"
                    control={form.control}
                    fieldType={formFieldTypes.INPUT}
                    label="Cost price"
                    placeholder="0.00"
                    type="number"
                    labelClassName={medicineEditLabelClass}
                    inputClassName={medicineEditControlClass}
                  />
                  <CustomFormField
                    name="price"
                    control={form.control}
                    fieldType={formFieldTypes.INPUT}
                    label="Sale price"
                    placeholder="0.00"
                    type="number"
                    labelClassName={medicineEditLabelClass}
                    inputClassName={medicineEditControlClass}
                  />
                  <div className="space-y-2">
                    <label htmlFor="quantity" className={medicineEditLabelClass}>Quantity &amp; unit</label>
                    <div className="grid grid-cols-[5.25rem_minmax(0,1fr)] gap-2">
                      <CustomFormField
                        name="quantity"
                        control={form.control}
                        fieldType={formFieldTypes.INPUT}
                        placeholder="0"
                        type="number"
                        inputClassName={medicineEditControlClass}
                      />
                      <Controller
                        name="unit"
                        control={form.control}
                        render={({ field }) => (
                          <Combobox
                            id="medicine-unit"
                            value={field.value}
                            onChange={field.onChange}
                            options={MEDICINE_UNIT_OPTIONS}
                            fullLabels
                            placeholder="Unit"
                            searchPlaceholder="Search units..."
                            className={medicineEditControlClass}
                          />
                        )}
                      />
                    </div>
                    {form.formState.errors.unit ? (
                      <p className="text-sm text-destructive">{form.formState.errors.unit.message}</p>
                    ) : null}
                  </div>
                  <CustomFormField
                    name="batch_number"
                    control={form.control}
                    fieldType={formFieldTypes.INPUT}
                    label="Batch number"
                    placeholder="Batch number"
                    labelClassName={medicineEditLabelClass}
                    inputClassName={medicineEditControlClass}
                  />
                  <CustomFormField
                    name="expiry_date"
                    control={form.control}
                    fieldType={formFieldTypes.CALENDAR}
                    label="Expiry date"
                    placeholder="Pick expiry date"
                    labelClassName={medicineEditLabelClass}
                    inputClassName={`${medicineEditControlClass} w-full justify-between px-3 font-normal`}
                  />
                  <CustomFormField
                    name="paid_amount"
                    control={form.control}
                    fieldType={formFieldTypes.INPUT}
                    label="Paid amount"
                    placeholder="0.00"
                    type="number"
                    labelClassName={medicineEditLabelClass}
                    inputClassName={medicineEditControlClass}
                  />
                </div>
                <PackSellingPanel
                  enabled={splitOn}
                  onEnabledChange={(on) => {
                    setSplitOn(on);
                    if (on) {
                      const current = Number(form.getValues("pack_size") ?? 1);
                      form.setValue("pack_size", current > 1 ? current : 10, { shouldDirty: true });
                      form.setValue("loose_unit", form.getValues("loose_unit") || "tablet", { shouldDirty: true });
                    } else {
                      form.setValue("pack_size", 1, { shouldDirty: true });
                      form.setValue("loose_unit", "", { shouldDirty: true });
                      form.setValue("loose_price", null, { shouldDirty: true });
                    }
                  }}
                  packSize={form.watch("pack_size") != null ? String(form.watch("pack_size")) : ""}
                  onPackSizeChange={(v) => form.setValue("pack_size", v === "" ? undefined : Math.floor(Number(v)), { shouldDirty: true })}
                  looseUnit={form.watch("loose_unit") ?? ""}
                  onLooseUnitChange={(v) => form.setValue("loose_unit", v, { shouldDirty: true })}
                  loosePrice={form.watch("loose_price") != null ? String(form.watch("loose_price")) : ""}
                  onLoosePriceChange={(v) => form.setValue("loose_price", v === "" ? null : Number(v), { shouldDirty: true })}
                  packLabel={unitLabel(form.watch("unit")).toLowerCase()}
                  salePrice={Number(form.watch("price") || 0)}
                  cost={Number(form.watch("cost") || 0)}
                  inputClassName={medicineEditControlClass}
                  labelClassName={medicineEditLabelClass}
                />
                <CriticalLevelPanel
                  amount={form.watch("critical_amount") != null ? String(form.watch("critical_amount")) : ""}
                  onAmountChange={(v) => form.setValue("critical_amount", v === "" ? null : Math.max(0, Math.floor(Number(v))), { shouldDirty: true })}
                  unit={form.watch("critical_unit") || form.watch("unit") || "piece"}
                  onUnitChange={(v) => form.setValue("critical_unit", v, { shouldDirty: true })}
                  inputClassName={medicineEditControlClass}
                  labelClassName={medicineEditLabelClass}
                />
                <div className="rounded-2xl border border-fuchsia-300/25 bg-fuchsia-400/6 p-4">
                  <PaidSummary
                    received={Number(medicineToEdit.received_quantity ?? medicineToEdit.quantity) + (Number(form.watch("quantity") || 0) - Number(medicineToEdit.quantity))}
                    cost={Number(form.watch("cost") || 0)}
                    paid={Number(form.watch("paid_amount") ?? 0)}
                  />
                </div>
                <div className="grid gap-4 lg:grid-cols-2">
                  <CustomFormField
                    name="description"
                    control={form.control}
                    fieldType={formFieldTypes.TEXTAREA}
                    label="Description"
                    placeholder="Enter medicine description"
                    labelClassName={medicineEditLabelClass}
                    inputClassName={medicineEditTextareaClass}
                  />
                  <CustomFormField
                    name="image_url"
                    control={form.control}
                    fieldType={formFieldTypes.IMAGE_UPLOADER}
                    label="Medicine image"
                    placeholder="Upload or take a medicine photo"
                    labelClassName={medicineEditLabelClass}
                    onUploadingChange={setEditUploading}
                  />
                </div>
              </section>

              <div className="flex flex-wrap justify-end gap-3 border-t border-white/10 pt-4">
                <Button type="button" variant="outline" className="border-white/14 bg-white/5" disabled={editUploading} onClick={onCancelEdit}>
                  Cancel
                </Button>
                <Button type="submit" disabled={loading || editUploading || !suppliers.length}>
                  {loading ? "Saving..." : editUploading ? "Uploading image..." : "Update medicine"}
                </Button>
              </div>
            </form>
            </DialogContent>
          </Dialog>
        ) : null}

        <Card className={cn(workspacePanelClass, "overflow-hidden")}>
          <CardContent className="space-y-5 p-5 sm:p-6">
            <SectionTitle
              icon={Pill}
              tint="emerald"
              title="Medicine inventory"
              subtitle="Search, filter and act on stock and expiry"
              right={
                <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  className="gap-1.5 bg-none bg-emerald-400 font-bold text-[#06231a] hover:bg-emerald-300"
                  onClick={() => setAdding(true)}
                >
                  <Plus className="size-4" />
                  Add medicine
                </Button>
                <ExportMenu
                  pdf={false}
                  build={() => {
                    const list = exportMedicines ?? medicines;
                    return {
                      fileName: "medicines",
                      title: "Medicine inventory",
                      subtitle: `${list.length} stock line${list.length === 1 ? "" : "s"}`,
                      sections: [
                        {
                          name: "Medicines",
                          columns: [
                            { header: "Medicine" },
                            { header: "Category" },
                            { header: "Dosage" },
                            { header: "Supplier" },
                            { header: "Batch" },
                            { header: "In stock", kind: "number" },
                            { header: "Unit" },
                            { header: "Pack size", kind: "number" },
                            { header: "Loose stock", kind: "number" },
                            { header: "Critical level" },
                            { header: "Critical now" },
                            { header: "Received", kind: "number" },
                            { header: "Cost price", kind: "money" },
                            { header: "Sale price", kind: "money" },
                            { header: "Total cost", kind: "money" },
                            { header: "Paid", kind: "money" },
                            { header: "Credit owed", kind: "money" },
                            { header: "Expiry" },
                          ],
                          rows: list.map((m) => [
                            m.name,
                            m.category ?? "",
                            DOSAGE_OPTIONS.find((d) => d.value === m.dosage)?.label ?? m.dosage ?? "",
                            m.supplier_name ?? "",
                            m.batch_number ?? "",
                            Number(m.quantity || 0),
                            unitLabel(m.unit),
                            Number(m.pack_size ?? 1),
                            Number(m.loose_stock ?? 0),
                            m.critical_amount != null ? criticalText(m) : "",
                            isCritical(m) ? "Yes" : "",
                            Number(m.received_quantity ?? m.quantity ?? 0),
                            Number(m.cost || 0),
                            Number(m.price || 0),
                            Number(m.total_cost ?? 0),
                            Number(m.paid_amount ?? 0),
                            Number(m.credit_amount ?? 0),
                            String(m.expiry_date ?? "").slice(0, 10),
                          ]),
                        },
                      ],
                    };
                  }}
                />
                </div>
              }
            />
            <ListToolbar
              search={medicineSearch}
              onSearchChange={onSearchChange}
              searchPlaceholder="Search medicines, category, supplier…"
              extra={
                <DateFilterPicker
                  value={medicineCreatedDate}
                  onChange={onCreatedDateChange}
                  placeholder="Filter by created date"
                  allowClear
                />
              }
            />

            {selectedItems.length ? (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-apex-orange/25 bg-apex-orange/8 px-3 py-2.5">
                <p className="mr-auto text-sm font-semibold text-white/85">
                  {selectedItems.length} selected
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setLossDialog({ items: selectedItems })}
                >
                  <PackageX className="mr-1.5 h-4 w-4 text-amber-300" />
                  Damaged / Recall
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="text-white/65"
                  onClick={() => setSelected({})}
                >
                  <X className="mr-1 h-4 w-4" />
                  Clear
                </Button>
              </div>
            ) : null}

            <div className={cn(workspaceInnerPanelClass, "overflow-hidden")}>
              <Table className="table-fixed">
                <TableHeader>
                  <TableRow className="border-white/10 hover:bg-transparent">
                    <TableHead className="w-9 px-2">
                      <Checkbox
                        checked={allPageSelected ? true : pageSelectedCount ? "indeterminate" : false}
                        disabled={!medicines.length}
                        onCheckedChange={(checked) => togglePage(checked === true)}
                        aria-label="Select all medicines on this page"
                      />
                    </TableHead>
                    {MEDICINE_COLUMNS.map(([label, width]) => (
                      <TableHead key={label} className={cn(tableHeadClass, "truncate px-2 tracking-wider", width)}>
                        {label}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {medicines.length ? (
                    medicines.map((item) => {
                      const expiry = getExpiryLevel(item.expiry_date);
                      return (
                        <TableRow
                          key={item.id}
                          className="border-white/8"
                          data-state={selected[String(item.id)] ? "selected" : undefined}
                        >
                          <TableCell className="px-2 py-2.5">
                            <Checkbox
                              checked={Boolean(selected[String(item.id)])}
                              onCheckedChange={(checked) => toggleOne(item, checked === true)}
                              aria-label={`Select ${item.name}`}
                            />
                          </TableCell>
                          <TableCell className="px-2 py-2.5">
                            <MedicineCell m={item} onOpen={() => openDetail(item)} />
                            <div className="mt-1.5 lg:pl-[2.875rem]">
                              <StockPills item={item} />
                            </div>
                          </TableCell>
                          <TableCell className="hidden px-2 py-2.5 lg:table-cell">
                            <p className="truncate font-semibold text-cyan-200" title={item.supplier_name}>{item.supplier_name || "—"}</p>
                            <p className="truncate text-xs text-sky-200">{item.supplier_phone || "No phone"}</p>
                          </TableCell>
                          <TableCell className="px-2 py-2.5">
                            <p className="truncate font-display font-bold tabular-nums text-emerald-300" title={formatCurrency(item.price)}>
                              {formatCurrency(item.price)}
                            </p>
                            {item.payment_status === "credit" ? (
                              <p className="truncate text-xs font-bold text-rose-300" title={`${formatCurrency(Number(item.credit_amount ?? 0))} still owed`}>
                                Owes {formatCurrency(Number(item.credit_amount ?? 0))}
                              </p>
                            ) : (
                              <p className="truncate text-xs font-semibold text-sky-200">Fully paid</p>
                            )}
                          </TableCell>
                          <TableCell className="hidden px-2 py-2.5 md:table-cell">
                            {item.expiry_date ? (
                              <>
                                <p className="truncate font-semibold text-white">{format(parseISO(item.expiry_date), "MMM d, yyyy")}</p>
                                <p
                                  className={cn(
                                    "truncate text-xs font-bold",
                                    expiry === "expired" ? "text-rose-300" : expiry === "soon" ? "text-amber-300" : "text-emerald-300",
                                  )}
                                >
                                  {expiry === "expired" ? "Expired" : expiry === "soon" ? "Expires soon" : "OK"}
                                </p>
                              </>
                            ) : (
                              <p className="truncate text-sm text-sky-200">No date</p>
                            )}
                          </TableCell>
                          <TableCell className="px-1.5 py-2.5">
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                size="icon-sm"
                                variant="outline"
                                onClick={() => onEdit(item)}
                                aria-label={`Edit ${item.name}`}
                                title={`Edit ${item.name}`}
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                size="icon-sm"
                                variant="outline"
                                disabled={Number(item.quantity) <= 0}
                                onClick={() => setLossDialog({ items: [item] })}
                                aria-label={`Register ${item.name} as damaged or recalled`}
                                title="Damaged / Recall"
                              >
                                <PackageX className="h-4 w-4 text-amber-300" />
                              </Button>
                              <ConfirmDeleteButton
                                title="Delete medicine?"
                                description={`Remove ${item.name} from inventory. This action cannot be undone.`}
                                onConfirm={() => onDelete(item.id)}
                                iconOnly
                                ariaLabel={`Delete ${item.name}`}
                              />
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  ) : (
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={MEDICINE_COLUMNS.length + 1} className="whitespace-normal p-4">
                        <EmptyState
                          icon={Pill}
                          tint="emerald"
                          title="No medicines found"
                          description="Try another search or use Add medicine."
                        />
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>

            <TablePagination
              page={medicinePage}
              pageSize={pageSize}
              totalCount={medicineCount}
              onPageChange={onPageChange}
              itemLabel="medicines"
            />
          </CardContent>
        </Card>
      </div>

      <BatchMedicineDialog open={adding} onOpenChange={setAdding} suppliers={suppliers} onSuccess={onRefresh} />
      <MedicineSheet line={detail} onClose={() => setDetail(null)} />

      <StockLossDialog
        open={lossDialog !== null}
        medicines={lossDialog?.items ?? []}
        onClose={() => setLossDialog(null)}
        onSuccess={async () => {
          setSelected({});
          await onRefresh();
        }}
      />
    </div>
  );
}
