"use client";

import { useEffect, useState } from "react";
import { format, parseISO } from "date-fns";
import type { UseFormReturn } from "react-hook-form";
import { Controller } from "react-hook-form";
import { Pencil, Plus, Printer, Receipt } from "lucide-react";
import { toast } from "sonner";
import { DOCUMENT_ACCEPT, printDocument } from "@/lib/printDocument";
import type { z } from "zod";

import CustomFormField, { formFieldTypes } from "@/components/customFormField";
import { ConfirmDeleteButton } from "@/components/manager/ConfirmDeleteButton";
import { EmptyState, ListToolbar, SectionTitle, tableHeadClass } from "@/components/manager/kit";
import { ExportMenu } from "@/components/manager/ExportMenu";
import { InvoiceCell, InvoiceSheet } from "@/components/manager/report/InvoiceDetail";
import { paginateItems, TablePagination } from "@/components/manager/TablePagination";
import { BatchInvoiceDialog } from "@/components/manager/batch/BatchInvoiceDialog";
import {
  workspaceInnerPanelClass,
  workspacePanelClass,
} from "@/components/manager/workspace";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import { FieldLabel } from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatCurrency } from "@/lib/format";
import { addInvoice } from "@/lib/validations";
import { cn } from "@/lib/utils";
import type { InvoiceData, SupplierData } from "@/lib/actions";

const INVOICE_PAGE_SIZE = 10;

const PILL = "inline-flex items-center rounded-full border px-2 py-0.5 text-[0.68rem] font-bold";

// Supplier and date drop out on narrow screens; the detail sheet keeps them.
const INVOICE_COLUMNS = [
  ["Invoice", "w-[32%] max-md:w-auto"],
  ["Supplier", "hidden md:table-cell"],
  ["Amount & status", "max-sm:w-[30%]"],
  ["Date", "hidden lg:table-cell"],
  ["Actions", "w-[7.25rem] text-right"],
] as const;

const radioCardClass =
  "flex min-h-10 w-full cursor-pointer items-center justify-center rounded-lg border border-[#10b981]/12 bg-white/[0.035] px-3 py-2 text-center transition has-[[data-state=checked]]:ring-2";
const radioLabelClass = "flex items-center justify-center text-center text-xs font-bold";

const radioToneClass = {
  teal: "has-[[data-state=checked]]:border-teal-400 has-[[data-state=checked]]:bg-teal-400/15 has-[[data-state=checked]]:ring-teal-400/45",
  orange:
    "has-[[data-state=checked]]:border-apex-orange has-[[data-state=checked]]:bg-apex-orange/15 has-[[data-state=checked]]:ring-apex-orange/45",
  emerald:
    "has-[[data-state=checked]]:border-emerald-400 has-[[data-state=checked]]:bg-emerald-400/15 has-[[data-state=checked]]:ring-emerald-400/45",
  red: "has-[[data-state=checked]]:border-red-400 has-[[data-state=checked]]:bg-red-400/15 has-[[data-state=checked]]:ring-red-400/45",
  blue: "has-[[data-state=checked]]:border-sky-400 has-[[data-state=checked]]:bg-sky-400/15 has-[[data-state=checked]]:ring-sky-400/45",
  amber:
    "has-[[data-state=checked]]:border-amber-400 has-[[data-state=checked]]:bg-amber-400/15 has-[[data-state=checked]]:ring-amber-400/45",
  purple:
    "has-[[data-state=checked]]:border-purple-400 has-[[data-state=checked]]:bg-purple-400/15 has-[[data-state=checked]]:ring-purple-400/45",
} as const;

function FormSection({
  kicker,
  title,
  children,
  className,
}: {
  kicker: string;
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn(workspaceInnerPanelClass, "p-4 sm:p-5", className)}>
      <div className="mb-4 border-b border-white/8 pb-3">
        <p className="text-[0.62rem] font-bold uppercase tracking-[0.22em] text-apex-orange-light/80">{kicker}</p>
        <p className="mt-1 text-sm font-semibold text-white/85">{title}</p>
      </div>
      {children}
    </div>
  );
}

function PaymentClassificationFields({
  form,
}: {
  form: UseFormReturn<z.infer<typeof addInvoice>>;
}) {
  // A credit invoice has no payment method yet; a paid one was settled by cash, bank or Telebirr.
  const onCredit = form.watch("invoice_status") === "unpaid";

  return (
    <div className={cn("grid gap-3", onCredit ? "lg:grid-cols-2" : "lg:grid-cols-3")}>
      <div className="space-y-4 rounded-xl border border-white/8 bg-white/2 p-3.5">
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-apex-orange-light/80">
          Invoice type
        </p>
        <Controller
          name="invoice_type"
          control={form.control}
          render={({ field }) => (
            <RadioGroup
              value={field.value}
              onValueChange={field.onChange}
              className="grid-cols-2 gap-2"
            >
              <FieldLabel
                htmlFor="invoice-type-purchase"
                className={cn(radioCardClass, radioToneClass.teal)}
              >
                <RadioGroupItem value="purchase" id="invoice-type-purchase" />
                <span className={radioLabelClass}>Purchase</span>
              </FieldLabel>
              <FieldLabel
                htmlFor="invoice-type-sale"
                className={cn(radioCardClass, radioToneClass.orange)}
              >
                <RadioGroupItem value="sale" id="invoice-type-sale" />
                <span className={radioLabelClass}>Sale</span>
              </FieldLabel>
            </RadioGroup>
          )}
        />
      </div>

      <div className="space-y-4 rounded-xl border border-white/8 bg-white/2 p-3.5">
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-apex-orange-light/80">
          Payment status
        </p>
        <Controller
          name="invoice_status"
          control={form.control}
          render={({ field }) => (
            <RadioGroup
              value={field.value}
              onValueChange={(value) => {
                field.onChange(value);
                const method = form.getValues("invoice_payment_method");
                if (value === "unpaid") form.setValue("invoice_payment_method", "Credit");
                else if (method === "Credit") form.setValue("invoice_payment_method", "Cash");
              }}
              className="grid-cols-2 gap-2"
            >
              <FieldLabel
                htmlFor="invoice-status-paid"
                className={cn(radioCardClass, radioToneClass.emerald)}
              >
                <RadioGroupItem value="paid" id="invoice-status-paid" />
                <span className={radioLabelClass}>Paid</span>
              </FieldLabel>
              <FieldLabel
                htmlFor="invoice-status-unpaid"
                className={cn(radioCardClass, radioToneClass.red)}
              >
                <RadioGroupItem value="unpaid" id="invoice-status-unpaid" />
                <span className={radioLabelClass}>Credit</span>
              </FieldLabel>
            </RadioGroup>
          )}
        />
      </div>

      {onCredit ? null : (
      <div className="space-y-4 rounded-xl border border-white/8 bg-white/2 p-3.5 animate-in fade-in-0 duration-200">
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-apex-orange-light/80">
          Payment method
        </p>
        <Controller
          name="invoice_payment_method"
          control={form.control}
          render={({ field }) => (
            <RadioGroup
              value={field.value}
              onValueChange={field.onChange}
              className="grid-cols-3 gap-2"
            >
              {(["Cash", "Bank", "Telebirr"] as const).map((method) => (
                <FieldLabel
                  key={method}
                  htmlFor={`invoice-method-${method}`}
                  className={cn(
                    radioCardClass,
                    method === "Cash"
                      ? radioToneClass.emerald
                      : method === "Bank"
                        ? radioToneClass.blue
                        : radioToneClass.purple,
                  )}
                >
                  <RadioGroupItem value={method} id={`invoice-method-${method}`} />
                  <span className={radioLabelClass}>{method}</span>
                </FieldLabel>
              ))}
            </RadioGroup>
          )}
        />
      </div>
      )}
    </div>
  );
}

function statusBadge(status: string) {
  const isPaid = status === "paid";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.12em]",
        isPaid
          ? "border-emerald-300/45 bg-emerald-400/15 text-emerald-200"
          : "border-rose-300/45 bg-rose-400/15 text-rose-200",
      )}
    >
      <span className={cn("size-1.5 rounded-full", isPaid ? "bg-emerald-300" : "bg-rose-300")} />
      {isPaid ? "Paid" : "Credit"}
    </span>
  );
}

export function InvoiceManagementSection({
  form,
  loading,
  invoiceToEdit,
  invoices,
  suppliers,
  onSubmit,
  onRefresh,
  onCancelEdit,
  onEdit,
  onDelete,
}: {
  form: UseFormReturn<z.infer<typeof addInvoice>>;
  loading: boolean;
  invoiceToEdit: InvoiceData | null;
  invoices: InvoiceData[];
  suppliers: SupplierData[];
  onSubmit: (data: z.infer<typeof addInvoice>) => void | Promise<void>;
  onRefresh: () => void | Promise<void>;
  onCancelEdit: () => void;
  onEdit: (invoice: InvoiceData) => void;
  onDelete: (id: string) => void | Promise<void>;
}) {
  const watchedAmount = form.watch("invoice_amount");
  const watchedStatus = form.watch("invoice_status");
  const previewAmount = Number(watchedAmount) || 0;
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [adding, setAdding] = useState(false);
  const [detail, setDetail] = useState<InvoiceData | null>(null);
  const [editUploading, setEditUploading] = useState(false);
  const filteredInvoices = invoices.filter((invoice) => {
    if (statusFilter !== "all" && invoice.invoice_status !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return [invoice.invoice_number, invoice.supplier_name, invoice.invoice_type, invoice.invoice_payment_method]
      .filter(Boolean)
      .some((field) => String(field).toLowerCase().includes(q));
  });
  const { items: pagedInvoices, safePage, totalCount } = paginateItems(filteredInvoices, page, INVOICE_PAGE_SIZE);

  useEffect(() => {
    if (page !== safePage) {
      setPage(safePage);
    }
  }, [page, safePage]);

  return (
    <div className="space-y-5">

      <div className="flex flex-col gap-6">
        {invoiceToEdit ? (
          <Dialog
            open
            onOpenChange={(open) => {
              if (open) return;
              if (editUploading) toast.info("Wait for the upload to finish");
              else onCancelEdit();
            }}
          >
            <DialogContent
              onInteractOutside={(event) => event.preventDefault()}
              className="max-h-[90vh] min-w-0 overflow-x-hidden overflow-y-auto p-0 text-white sm:max-w-5xl">
              <DialogHeader className="border-b border-white/10 px-6 py-5 pr-14">
                <div className="flex items-center gap-3">
                  <span className="tint-icon tint-sky flex size-10 shrink-0 items-center justify-center rounded-xl">
                    <Receipt className="size-5" />
                  </span>
                  <div>
                    <DialogTitle className="font-display text-xl font-bold text-white">Edit invoice</DialogTitle>
                    <DialogDescription className="mt-0.5 text-sm text-white/60">Update the invoice details, payment state, and supporting information.</DialogDescription>
                  </div>
                </div>
              </DialogHeader>

              <div className={cn(workspaceInnerPanelClass, "mx-5 mt-5 flex items-center justify-between gap-4 bg-apex-orange/8 p-4") }>
                <div>
                  <p className="text-[0.62rem] font-bold uppercase tracking-[0.2em] text-white/40">Live preview</p>
                  <p className="mt-1 font-display text-2xl font-bold text-apex-orange-light">{formatCurrency(previewAmount)}</p>
                </div>
                <div className="text-right">
                  <p className="text-[0.62rem] font-bold uppercase tracking-[0.2em] text-white/40">Status</p>
                  <div className="mt-1.5">{statusBadge(watchedStatus || "unpaid")}</div>
                </div>
              </div>

              <form
                className="grid gap-5 p-5 sm:p-6"
                onSubmit={form.handleSubmit((data) => {
                  if (editUploading) {
                    toast.info("Wait for the upload to finish");
                    return;
                  }
                  return onSubmit(data);
                })}
              >
                <div className="grid gap-3 md:grid-cols-3">
                  <CustomFormField
                    name="invoice_number"
                    control={form.control}
                    fieldType={formFieldTypes.INPUT}
                    label="Invoice number"
                    placeholder="e.g. INV-2026-0042"
                    labelClassName="text-xs font-semibold text-white/65"
                    inputClassName="h-11 rounded-lg border-white/14 bg-[var(--base-main)] text-white placeholder:text-white/35 shadow-none focus-visible:border-teal-400/60 focus-visible:ring-teal-400/20"
                  />
                  <div className="space-y-2">
                    <label htmlFor="invoice-supplier" className="text-xs font-semibold text-white/65">Supplier</label>
                    <Controller
                      name="supplier_id"
                      control={form.control}
                      render={({ field }) => (
                        <Combobox
                          id="invoice-supplier"
                          value={field.value}
                          onChange={field.onChange}
                          options={suppliers.map((supplier) => ({
                            label: supplier.supplier_name,
                            value: supplier.id,
                          }))}
                          placeholder={suppliers.length ? "Select supplier" : "Add suppliers first"}
                          searchPlaceholder="Search suppliers..."
                          disabled={!suppliers.length}
                          className="h-11 rounded-lg border-white/14 bg-[var(--base-main)] text-white placeholder:text-white/35 shadow-none focus-visible:border-teal-400/60 focus-visible:ring-teal-400/20"
                        />
                      )}
                    />
                    {form.formState.errors.supplier_id ? (
                      <p className="text-sm text-destructive">{form.formState.errors.supplier_id.message}</p>
                    ) : null}
                  </div>
                  <CustomFormField
                    name="invoice_date"
                    control={form.control}
                    fieldType={formFieldTypes.CALENDAR}
                    label="Invoice date"
                    placeholder="Pick invoice date"
                    labelClassName="text-xs font-semibold text-white/65"
                    inputClassName="h-11 w-full justify-between rounded-lg border-white/14 bg-[var(--base-main)] px-3 text-white shadow-none focus-visible:border-teal-400/60 focus-visible:ring-teal-400/20"
                  />
                </div>

                <CustomFormField
                  name="invoice_amount"
                  control={form.control}
                  fieldType={formFieldTypes.INPUT}
                  label="Invoice amount"
                  placeholder="0.00"
                  type="number"
                  labelClassName="text-xs font-semibold text-white/65"
                  inputClassName="h-11 rounded-lg border-white/14 bg-[var(--base-main)] text-white placeholder:text-white/35 shadow-none focus-visible:border-teal-400/60 focus-visible:ring-teal-400/20"
                />

                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <p className="text-[0.62rem] font-bold uppercase tracking-[0.2em] text-apex-orange-light/80">
                      Payment & classification
                    </p>
                    <span className="h-px flex-1 bg-linear-to-r from-white/12 to-transparent" />
                  </div>
                  <PaymentClassificationFields form={form} />
                </div>

                <div className="grid gap-3 lg:grid-cols-[1.25fr_0.75fr]">
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-white/65">Document</p>
                    <CustomFormField
                      name="invoice_image"
                      control={form.control}
                      fieldType={formFieldTypes.IMAGE_UPLOADER}
                      label="Invoice image"
                      placeholder="Upload invoice scan, PDF or receipt photo"
                      accept={DOCUMENT_ACCEPT}
                      onUploadingChange={setEditUploading}
                      className="items-center **:data-[slot=field-label]:text-center"
                    />
                  </div>
                  <div className="flex items-end">
                    <div className="w-full rounded-xl border border-white/10 bg-white/3 p-4 text-sm text-white/70">
                      <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/45">Summary</p>
                      <p className="mt-2 font-medium text-white/85">{form.watch("invoice_number") || "Untitled invoice"}</p>
                      <p className="mt-2 text-xs text-white/60">{suppliers.find((supplier) => supplier.id === form.watch("supplier_id"))?.supplier_name || "No supplier selected"}</p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap justify-end gap-3 border-t border-white/10 pt-4">
                  <Button type="button" variant="outline" className="border-white/14 bg-white/5" disabled={editUploading} onClick={onCancelEdit}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={loading || editUploading || !suppliers.length}>
                    {loading ? "Saving..." : editUploading ? "Uploading..." : "Update invoice"}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        ) : null}

        <Card className={cn(workspacePanelClass, "overflow-hidden")}>
          <CardContent className="space-y-5 p-5 sm:p-6">
            <SectionTitle
              icon={Receipt}
              tint="sky"
              title="Invoice records"
              subtitle={`Showing ${filteredInvoices.length} of ${invoices.length} · supplier and sales invoices`}
              right={
                <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  className="gap-1.5 bg-none bg-emerald-400 font-bold text-[#06231a] hover:bg-emerald-300"
                  onClick={() => setAdding(true)}
                >
                  <Plus className="size-4" />
                  Add invoice
                </Button>
                <ExportMenu
                  build={() => {
                    const total = filteredInvoices.reduce((sum, i) => sum + Number(i.invoice_amount || 0), 0);
                    const unpaid = filteredInvoices.filter((i) => i.invoice_status === "unpaid").reduce((sum, i) => sum + Number(i.invoice_amount || 0), 0);
                    return {
                      fileName: "invoices",
                      title: "Invoices",
                      subtitle: `${filteredInvoices.length} invoice${filteredInvoices.length === 1 ? "" : "s"} in the current view`,
                      summary: [
                        ["Invoices", filteredInvoices.length],
                        ["Total amount", total],
                        ["Credit amount", unpaid],
                        ["Paid amount", total - unpaid],
                      ],
                      sections: [
                        {
                          name: "Invoices",
                          heading: "Invoice records",
                          columns: [
                            { header: "Invoice no." },
                            { header: "Supplier" },
                            { header: "Type" },
                            { header: "Date" },
                            { header: "Payment method" },
                            { header: "Status" },
                            { header: "Amount", kind: "money" },
                          ],
                          rows: filteredInvoices.map((i) => [
                            i.invoice_number,
                            i.supplier_name ?? "",
                            i.invoice_type,
                            String(i.invoice_date ?? "").slice(0, 10),
                            i.invoice_status === "paid" ? i.invoice_payment_method : "",
                            i.invoice_status === "paid" ? "Paid" : "Credit",
                            Number(i.invoice_amount || 0),
                          ]),
                          totals: ["Total", "", "", "", "", "", total],
                        },
                      ],
                    };
                  }}
                />
                </div>
              }
            />
            <ListToolbar
              search={search}
              onSearchChange={(value) => { setSearch(value); setPage(1); }}
              searchPlaceholder="Search invoice, supplier or type…"
              filterValue={statusFilter}
              onFilterChange={(value) => { setStatusFilter(value); setPage(1); }}
              filterPlaceholder="Filter by status…"
              filterOptions={[
                { value: "all", label: "All statuses" },
                { value: "paid", label: "Paid" },
                { value: "unpaid", label: "Credit" },
              ]}
            />
            <div className={cn(workspaceInnerPanelClass, "overflow-hidden")}>
              <Table className="table-fixed">
                <TableHeader>
                  <TableRow className="border-white/10 hover:bg-transparent">
                    {INVOICE_COLUMNS.map(([label, width]) => (
                      <TableHead key={label} className={cn(tableHeadClass, "truncate px-2.5 tracking-wider", width)}>
                        {label}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pagedInvoices.length ? (
                    pagedInvoices.map((invoice) => (
                      <TableRow key={invoice.id} className="border-white/8">
                        <TableCell className="px-2.5 py-2.5">
                          <InvoiceCell invoice={invoice} onOpen={() => setDetail(invoice)} />
                          <div className="mt-1.5 flex flex-wrap gap-1 sm:pl-[2.875rem]">
                            <span className={cn(PILL, "border-cyan-300/50 bg-cyan-400/15 text-cyan-200")}>
                              {invoice.invoice_type === "sale" ? "Sale" : "Purchase"}
                            </span>
                            {invoice.invoice_status === "paid" ? (
                              <span className={cn(PILL, "border-violet-300/50 bg-violet-400/15 text-violet-200")}>
                                {invoice.invoice_payment_method}
                              </span>
                            ) : null}
                          </div>
                        </TableCell>
                        <TableCell className="hidden px-2.5 py-2.5 md:table-cell">
                          <p className="truncate font-semibold text-cyan-200" title={invoice.supplier_name}>
                            {invoice.supplier_name || "No supplier"}
                          </p>
                        </TableCell>
                        <TableCell className="px-2.5 py-2.5">
                          <p className="truncate font-display font-bold tabular-nums text-emerald-300" title={formatCurrency(invoice.invoice_amount)}>
                            {formatCurrency(invoice.invoice_amount)}
                          </p>
                          <p className={cn("text-xs font-bold", invoice.invoice_status === "paid" ? "text-sky-200" : "text-rose-300")}>
                            {invoice.invoice_status === "paid" ? "Paid" : "Credit"}
                          </p>
                        </TableCell>
                        <TableCell className="hidden px-2.5 py-2.5 lg:table-cell">
                          <p className="truncate font-semibold text-white">{format(parseISO(invoice.invoice_date), "MMM d, yyyy")}</p>
                        </TableCell>
                        <TableCell className="px-1.5 py-2.5">
                          <div className="flex items-center justify-end gap-1">
                            {invoice.invoice_image ? (
                              <Button
                                size="icon-sm"
                                variant="outline"
                                onClick={() => void printDocument(invoice.invoice_image as string)}
                                aria-label={`Print invoice ${invoice.invoice_number}`}
                                title="Print the scanned invoice"
                              >
                                <Printer className="h-4 w-4" />
                              </Button>
                            ) : null}
                            <Button
                              size="icon-sm"
                              variant="outline"
                              onClick={() => onEdit(invoice)}
                              aria-label={`Edit invoice ${invoice.invoice_number}`}
                              title={`Edit invoice ${invoice.invoice_number}`}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <ConfirmDeleteButton
                              title="Delete invoice?"
                              description={`Delete invoice ${invoice.invoice_number}. This action cannot be undone.`}
                              onConfirm={() => onDelete(invoice.id)}
                              iconOnly
                              ariaLabel={`Delete invoice ${invoice.invoice_number}`}
                            />
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={INVOICE_COLUMNS.length} className="whitespace-normal p-4">
                        <EmptyState
                          icon={Receipt}
                          tint="sky"
                          title={invoices.length ? "No invoices match" : "No invoices added yet"}
                          description={invoices.length ? "Try another search or status." : "Use Add invoice to record the first one."}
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
                pageSize={INVOICE_PAGE_SIZE}
                totalCount={totalCount}
                onPageChange={setPage}
                itemLabel="invoices"
              />
            ) : null}
          </CardContent>
        </Card>
      </div>

      <BatchInvoiceDialog open={adding} onOpenChange={setAdding} suppliers={suppliers} onSuccess={onRefresh} />
      <InvoiceSheet invoice={detail} onClose={() => setDetail(null)} />
    </div>
  );
}
