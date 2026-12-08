"use client";

import { useEffect, useState } from "react";
import type { UseFormReturn } from "react-hook-form";
import { Mail, Pencil, Phone, Plus, Truck } from "lucide-react";
import type { z } from "zod";

import CustomFormField, { formFieldTypes } from "@/components/customFormField";
import { EmptyState, InitialsAvatar, ListToolbar, SectionTitle, tableHeadClass } from "@/components/manager/kit";
import { ExportMenu } from "@/components/manager/ExportMenu";
import { SupplierCell, SupplierSheet, supplierTotals, type SupplierRecord } from "@/components/manager/report/SupplierDetail";
import { BatchSupplierDialog } from "@/components/manager/batch/BatchSupplierDialog";
import { paginateItems, TablePagination } from "@/components/manager/TablePagination";
import {
  workspaceInnerPanelClass,
  workspacePanelClass,
} from "@/components/manager/workspace";
import { ConfirmDeleteButton } from "@/components/manager/ConfirmDeleteButton";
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
import { addSupplier } from "@/lib/validations";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { InvoiceData, MedicineData, SupplierData } from "@/lib/actions";

const SUPPLIER_PAGE_SIZE = 10;
const PILL = "inline-flex items-center rounded-full border px-2 py-0.5 text-[0.68rem] font-bold tabular-nums";

// Contact drops out on narrow screens; the detail sheet keeps it.
const SUPPLIER_COLUMNS = [
  ["Supplier", "w-[38%] max-md:w-auto"],
  ["Contact", "hidden md:table-cell"],
  ["Owed", "max-sm:w-[34%]"],
  ["Actions", "w-[5.5rem] text-right"],
] as const;

const supplierEditControlClass =
  "h-11 rounded-lg border-white/14 bg-[var(--base-main)] text-white placeholder:text-white/35 shadow-none focus-visible:border-teal-400/60 focus-visible:ring-teal-400/20";
const supplierEditLabelClass = "text-xs font-semibold text-white/65";

export function SupplierManagementSection({
  form,
  loading,
  supplierToEdit,
  suppliers,
  medicines,
  invoices,
  onSubmit,
  onRefresh,
  onCancelEdit,
  onEdit,
  onDelete,
}: {
  form: UseFormReturn<z.infer<typeof addSupplier>>;
  loading: boolean;
  supplierToEdit: SupplierData | null;
  suppliers: SupplierData[];
  medicines: MedicineData[];
  invoices: InvoiceData[];
  onSubmit: (data: z.infer<typeof addSupplier>) => void | Promise<void>;
  onRefresh: () => void | Promise<void>;
  onCancelEdit: () => void;
  onEdit: (supplier: SupplierData) => void;
  onDelete: (id: string) => void | Promise<void>;
}) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [adding, setAdding] = useState(false);
  const [detail, setDetail] = useState<SupplierRecord | null>(null);

  const filteredSuppliers = suppliers.filter((supplier) => {
    const hasMedicines = medicines.some((m) => m.supplier_name === supplier.supplier_name);
    const hasInvoices = invoices.some((i) => i.supplier_name === supplier.supplier_name);
    if (filter === "medicines" && !hasMedicines) return false;
    if (filter === "invoices" && !hasInvoices) return false;
    if (filter === "unlinked" && (hasMedicines || hasInvoices)) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return [supplier.supplier_name, supplier.supplier_phone, supplier.supplier_email]
      .filter(Boolean)
      .some((field) => String(field).toLowerCase().includes(q));
  });
  const { items: pagedSuppliers, safePage, totalCount } = paginateItems(filteredSuppliers, page, SUPPLIER_PAGE_SIZE);

  useEffect(() => {
    if (page !== safePage) {
      setPage(safePage);
    }
  }, [page, safePage]);

  return (
    <div className="flex flex-col gap-6">
      {supplierToEdit ? (
        <Dialog open onOpenChange={(open) => { if (!open) onCancelEdit(); }}>
          <DialogContent
            onInteractOutside={(event) => event.preventDefault()}
            className="max-h-[90vh] min-w-0 overflow-x-hidden overflow-y-auto p-0 text-white sm:max-w-3xl">
            <DialogHeader className="border-b border-white/10 px-6 py-5 pr-14">
              <div className="flex items-center gap-3">
                <span className="tint-icon tint-teal flex size-10 shrink-0 items-center justify-center rounded-xl">
                  <Truck className="size-5" />
                </span>
                <div>
                  <DialogTitle className="font-display text-xl font-bold text-white">Edit supplier</DialogTitle>
                  <DialogDescription className="mt-0.5 text-sm text-white/60">Update the supplier profile and contact details.</DialogDescription>
                </div>
              </div>
            </DialogHeader>
            <form className="grid gap-5 p-5 sm:p-6" onSubmit={form.handleSubmit(onSubmit)}>
              <div className="grid gap-3 md:grid-cols-[1.45fr_0.95fr]">
                <CustomFormField
                  name="supplier_name"
                  control={form.control}
                  fieldType={formFieldTypes.INPUT}
                  label="Supplier name"
                  placeholder="Enter supplier name"
                  labelClassName={supplierEditLabelClass}
                  inputClassName={supplierEditControlClass}
                />
                <CustomFormField
                  name="supplier_phone"
                  control={form.control}
                  fieldType={formFieldTypes.PHONE_INPUT}
                  label="Supplier phone"
                  placeholder="Enter supplier phone"
                  labelClassName={supplierEditLabelClass}
                  inputClassName={supplierEditControlClass}
                />
              </div>
              <CustomFormField
                name="supplier_email"
                control={form.control}
                fieldType={formFieldTypes.INPUT}
                label="Supplier email"
                placeholder="Enter supplier email"
                type="email"
                labelClassName={supplierEditLabelClass}
                inputClassName={supplierEditControlClass}
              />
              <div className="flex flex-wrap justify-end gap-3 border-t border-white/10 pt-4">
                <Button type="button" variant="outline" className="border-white/14 bg-white/5" onClick={onCancelEdit}>
                  Cancel
                </Button>
                <Button type="submit" disabled={loading}>
                  {loading ? "Saving..." : "Update supplier"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      ) : null}

      <Card className={cn(workspacePanelClass, "overflow-hidden p-0")}>
        <CardContent className="space-y-5 p-5 sm:p-6">
          <SectionTitle
            icon={Truck}
            tint="teal"
            title="Supplier records"
            subtitle={`Showing ${filteredSuppliers.length} of ${suppliers.length} · linked medicines and invoices`}
            right={
              <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                className="gap-1.5 bg-none bg-emerald-400 font-bold text-[#06231a] hover:bg-emerald-300"
                onClick={() => setAdding(true)}
              >
                <Plus className="size-4" />
                Add supplier
              </Button>
              <ExportMenu
                pdf={false}
                build={() => ({
                  fileName: "suppliers",
                  title: "Suppliers",
                  subtitle: `${filteredSuppliers.length} supplier${filteredSuppliers.length === 1 ? "" : "s"} in the current view`,
                  sections: [
                    {
                      name: "Suppliers",
                      columns: [
                        { header: "Supplier" },
                        { header: "Phone" },
                        { header: "Email" },
                        { header: "Medicines", kind: "number" },
                        { header: "Invoices", kind: "number" },
                        { header: "Credit invoices", kind: "money" },
                      ],
                      rows: filteredSuppliers.map((sup) => {
                        const theirInvoices = invoices.filter((i) => i.supplier_name === sup.supplier_name);
                        return [
                          sup.supplier_name,
                          sup.supplier_phone,
                          sup.supplier_email,
                          medicines.filter((m) => m.supplier_name === sup.supplier_name).length,
                          theirInvoices.length,
                          theirInvoices.filter((i) => i.invoice_status === "unpaid").reduce((sum, i) => sum + Number(i.invoice_amount || 0), 0),
                        ];
                      }),
                    },
                  ],
                })}
              />
              </div>
            }
          />
          <ListToolbar
            search={search}
            onSearchChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            searchPlaceholder="Search supplier, phone or email…"
            filterValue={filter}
            onFilterChange={(value) => {
              setFilter(value);
              setPage(1);
            }}
            filterPlaceholder="Filter suppliers…"
            filterOptions={[
              { value: "all", label: "All suppliers" },
              { value: "medicines", label: "With medicines" },
              { value: "invoices", label: "With invoices" },
              { value: "unlinked", label: "No linked records" },
            ]}
          />
          <div className={cn(workspaceInnerPanelClass, "overflow-hidden")}>
          <Table className="table-fixed">
            <TableHeader>
              <TableRow className="border-white/10 hover:bg-transparent">
                {SUPPLIER_COLUMNS.map(([label, width]) => (
                  <TableHead key={label} className={cn(tableHeadClass, "truncate px-2.5 tracking-wider", width)}>
                    {label}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {pagedSuppliers.length ? (
                pagedSuppliers.map((supplier) => {
                  const record: SupplierRecord = {
                    supplier,
                    medicines: medicines.filter((medicine) => medicine.supplier_name === supplier.supplier_name),
                    invoices: invoices.filter((invoice) => invoice.supplier_name === supplier.supplier_name),
                  };
                  const { stockOwed, invoiceOwed } = supplierTotals(record);

                  return (
                    <TableRow key={supplier.id} className="border-white/8">
                      <TableCell className="px-2.5 py-2.5">
                        <SupplierCell record={record} onOpen={() => setDetail(record)} />
                        <div className="mt-1.5 flex flex-wrap gap-1 sm:pl-11">
                          <span className={cn(PILL, record.medicines.length ? "border-cyan-300/50 bg-cyan-400/15 text-cyan-200" : "border-white/20 bg-white/8 text-sky-200")}>
                            {record.medicines.length} medicine{record.medicines.length === 1 ? "" : "s"}
                          </span>
                          <span className={cn(PILL, record.invoices.length ? "border-violet-300/50 bg-violet-400/15 text-violet-200" : "border-white/20 bg-white/8 text-sky-200")}>
                            {record.invoices.length} invoice{record.invoices.length === 1 ? "" : "s"}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="hidden px-2.5 py-2.5 md:table-cell">
                        <p className="flex items-center gap-1.5 font-semibold text-white">
                          <Phone className="size-3.5 shrink-0 text-emerald-300" />
                          <span className="truncate">{supplier.supplier_phone || "No phone"}</span>
                        </p>
                        <p className="flex items-center gap-1.5 text-xs text-sky-200">
                          <Mail className="size-3.5 shrink-0 text-cyan-300" />
                          <span className="truncate" title={supplier.supplier_email}>{supplier.supplier_email || "No email"}</span>
                        </p>
                      </TableCell>
                      <TableCell className="px-2.5 py-2.5">
                        {stockOwed || invoiceOwed ? (
                          <>
                            <p className="truncate font-bold text-rose-300" title="Owed on stock">
                              Stock {formatCurrency(stockOwed)}
                            </p>
                            <p className="truncate text-xs font-semibold text-amber-300" title="Unpaid invoices">
                              Invoices {formatCurrency(invoiceOwed)}
                            </p>
                          </>
                        ) : (
                          <p className="truncate font-bold text-emerald-300">Nothing owed</p>
                        )}
                      </TableCell>
                      <TableCell className="px-1.5 py-2.5">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            size="icon-sm"
                            variant="outline"
                            onClick={() => onEdit(supplier)}
                            aria-label={`Edit ${supplier.supplier_name}`}
                            title={`Edit ${supplier.supplier_name}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <ConfirmDeleteButton
                            title="Delete supplier?"
                            description={`Delete ${supplier.supplier_name}. Medicines already linked to it may lose that supplier reference later if you rework records.`}
                            onConfirm={() => onDelete(supplier.id)}
                            iconOnly
                            ariaLabel={`Delete ${supplier.supplier_name}`}
                          />
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              ) : (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={SUPPLIER_COLUMNS.length} className="whitespace-normal p-4">
                    <EmptyState
                      icon={Truck}
                      tint="teal"
                      title={suppliers.length ? "No suppliers match" : "No suppliers added yet"}
                      description={suppliers.length ? "Try another search or filter." : "Use Add supplier to create the first one."}
                    />
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
          </div>

          {totalCount > 0 ? (
            <TablePagination
              page={safePage}
              pageSize={SUPPLIER_PAGE_SIZE}
              totalCount={totalCount}
              onPageChange={setPage}
              itemLabel="suppliers"
            />
          ) : null}
        </CardContent>
      </Card>

      <BatchSupplierDialog open={adding} onOpenChange={setAdding} onSuccess={onRefresh} />
      <SupplierSheet record={detail} onClose={() => setDetail(null)} />
    </div>
  );
}
