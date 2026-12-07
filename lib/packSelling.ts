import type { MedicineData } from "@/lib/actions";
import { MEDICINE_UNIT_OPTIONS, pluralWord, unitLabel } from "@/lib/medicineUnits";

/** A sale line counts whole packs (strips, boxes...) or loose units (tablets...). */
export type SaleUnit = "pack" | "loose";

export const LOOSE_UNIT_OPTIONS = [
  { value: "tablet", label: "Tablet" },
  { value: "strip", label: "Strip" },
  { value: "sachet", label: "Sachet" },
  { value: "ampoule", label: "Ampoule" },
  { value: "vial", label: "Vial" },
  { value: "bottle", label: "Bottle" },
  { value: "tube", label: "Tube" },
  { value: "tin", label: "Tin" },
  { value: "bag", label: "Bag" },
  { value: "roll", label: "Roll" },
  { value: "each", label: "Each" },
  { value: "piece", label: "Piece" },
] as const;

export const packSize = (m: Pick<MedicineData, "pack_size">) => Math.max(1, Number(m.pack_size) || 1);

/** Medicines with a pack size above 1 can also be sold by the loose unit. */
export const isSplittable = (m: Pick<MedicineData, "pack_size">) => packSize(m) > 1;

export const looseName = (m: Pick<MedicineData, "loose_unit">) => (m.loose_unit || "piece").toLowerCase();

export const packName = (m: Pick<MedicineData, "unit">) => unitLabel(m.unit).toLowerCase();

export const plural = pluralWord;

export const unitWord = (m: MedicineData, saleUnit: SaleUnit, count = 2) =>
  plural(saleUnit === "loose" ? looseName(m) : packName(m), count);

/** What one unit of the chosen kind costs the customer (list price, before any discount). */
export function unitPrice(m: MedicineData, saleUnit: SaleUnit = "pack"): number {
  if (saleUnit === "pack" || !isSplittable(m)) return Number(m.price);
  if (m.loose_unit_price != null && m.loose_unit_price !== "") return Number(m.loose_unit_price);
  if (m.loose_price != null && m.loose_price !== "") return Number(m.loose_price);
  return Math.round((Number(m.price) / packSize(m)) * 100) / 100;
}

/** Packs stocked out to the dispensary: the only ones that can be sold. */
export const readyPacks = (m: MedicineData) =>
  Math.max(0, Math.min(Number(m.dispensary_quantity || 0), Number(m.quantity || 0)));

/** Packs still in the store, waiting to be stocked out. */
export const storePacks = (m: MedicineData) => Math.max(0, Number(m.quantity || 0) - readyPacks(m));

/** True when something is ready to sell, counting loose units from an opened pack. */
export const isSellable = (m: MedicineData) => readyPacks(m) > 0 || Number(m.loose_stock || 0) > 0;

/** The unit a new order starts in: loose when only an opened pack is left. */
export const defaultSaleUnit = (m: MedicineData): SaleUnit =>
  readyPacks(m) === 0 && isSplittable(m) && Number(m.loose_stock || 0) > 0 ? "loose" : "pack";

/** The most that can be sold in the chosen unit. */
export const maxQuantity = (m: MedicineData, saleUnit: SaleUnit = "pack") =>
  saleUnit === "loose" && isSplittable(m)
    ? readyPacks(m) * packSize(m) + Number(m.loose_stock || 0)
    : readyPacks(m);

/** True when something can be sold today, counting loose stock from an opened pack. */
export const hasStock = (m: MedicineData) => Number(m.quantity || 0) > 0 || Number(m.loose_stock || 0) > 0;

/** "3 strips + 4 tablets", or just "3 strips" when nothing is opened. */
export function stockText(m: MedicineData): string {
  const packs = Number(m.quantity || 0);
  const loose = Number(m.loose_stock || 0);
  const parts: string[] = [];
  if (packs > 0 || !loose || !isSplittable(m)) parts.push(`${packs} ${plural(packName(m), packs)}`);
  if (isSplittable(m) && loose > 0) parts.push(`${loose} ${plural(looseName(m), loose)}`);
  return parts.join(" + ");
}

/** Sold quantity in whole packs (a loose sale is a fraction of one). */
export const soldPacks = (p: { quantity: number | string; pack_quantity?: number | string | null }) =>
  p.pack_quantity != null && p.pack_quantity !== "" ? Number(p.pack_quantity) : Number(p.quantity);

/** Up to two decimals, no trailing zeros: 3, 0.3, 12.5. */
export const trimNumber = (n: number) => (Math.round(n * 100) / 100).toLocaleString("en-US", { maximumFractionDigits: 2 });

/** Every unit name in one list: the medicine units, then any loose unit not already in it. */
export const ALL_UNIT_OPTIONS = (() => {
  const base = MEDICINE_UNIT_OPTIONS.filter((o) => o.value !== "other");
  const seen = new Set(base.map((o) => o.value as string));
  const extra = LOOSE_UNIT_OPTIONS.filter((o) => !seen.has(o.value)).map((o) => ({ value: o.value as string, label: o.label as string }));
  return [...base.map((o) => ({ value: o.value as string, label: o.label })), ...extra];
})();

const unitName = (value: string) => {
  const found = ALL_UNIT_OPTIONS.find((o) => o.value === value);
  return found ? found.label.replace(/\s*\(.*\)\s*$/, "").toLowerCase() : value;
};

/** True when the critical level counts loose units (tablets...) rather than whole packs. */
function criticalIsLoose(m: MedicineData): boolean {
  if (!isSplittable(m)) return false;
  const unit = (m.critical_unit || "").toLowerCase();
  return unit === "loose" || (unit !== "" && unit === looseName(m));
}

/** Stock on hand counted in the unit the critical level is set in. */
export function stockInCriticalUnit(m: MedicineData): number {
  const packs = Number(m.quantity || 0);
  const loose = Number(m.loose_stock || 0);
  if (criticalIsLoose(m)) return packs * packSize(m) + loose;
  return isSplittable(m) ? packs + loose / packSize(m) : packs;
}

/** True once stock has fallen to the critical amount (or below), when one is set. */
export function isCritical(m: MedicineData): boolean {
  if (m.critical_amount == null || m.critical_amount === ("" as unknown)) return false;
  return stockInCriticalUnit(m) <= Number(m.critical_amount);
}

/** "5 packets" / "30 tablets": the critical level in words. */
export function criticalText(m: MedicineData): string {
  const amount = Number(m.critical_amount ?? 0);
  const chosen = (m.critical_unit || "").toLowerCase();
  const word = criticalIsLoose(m) ? looseName(m) : chosen && chosen !== "pack" ? unitName(chosen) : packName(m);
  return `${amount} ${plural(word, amount)}`;
}

/** Stock status from facts only: nothing left, at the manager's critical level, or fine. */
export function stockStatus(m: MedicineData): "out" | "critical" | "ok" {
  if (!hasStock(m)) return "out";
  return isCritical(m) ? "critical" : "ok";
}
