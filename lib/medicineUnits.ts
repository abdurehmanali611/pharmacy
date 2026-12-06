export const MEDICINE_UNITS = [
  { value: "litre", label: "Litre", abbr: "L" },
  { value: "kilogram", label: "Kilogram", abbr: "kg" },
  { value: "piece", label: "Piece", abbr: "pc" },
  { value: "packet", label: "Packet", abbr: "pkt" },
  { value: "box", label: "Box", abbr: "bx" },
  { value: "dozen", label: "Dozen", abbr: "doz" },
  { value: "other", label: "Other", abbr: "" },
] as const;

/** Options for dropdowns: the full name with its abbreviation, e.g. "Kilogram (kg)". */
export const MEDICINE_UNIT_OPTIONS = MEDICINE_UNITS.map((u) => ({
  value: u.value,
  label: u.abbr ? `${u.label} (${u.abbr})` : u.label,
}));

export const DEFAULT_MEDICINE_UNIT = "piece";

export function unitLabel(value?: string | null): string {
  return MEDICINE_UNITS.find((u) => u.value === value)?.label ?? "Piece";
}

/** "12 Boxes", "1 Litre": the unit name, pluralised for counts other than 1. */
export function quantityWithUnit(quantity: number | string, unit?: string | null): string {
  const n = Number(quantity);
  const label = unitLabel(unit);
  if (n === 1 || label === "Other") return `${n} ${label.toLowerCase()}`;
  const plural = label === "Box" ? "Boxes" : label === "Piece" ? "Pieces" : label === "Packet" ? "Packets" : label === "Dozen" ? "Dozen" : label === "Litre" ? "Litres" : label === "Kilogram" ? "Kilograms" : label;
  return `${n} ${plural.toLowerCase()}`;
}
