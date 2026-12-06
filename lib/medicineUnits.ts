export const MEDICINE_UNITS = [
  { value: "litre", label: "Litre", abbr: "L" },
  { value: "kilogram", label: "Kilogram", abbr: "kg" },
  { value: "piece", label: "Piece", abbr: "pc" },
  { value: "packet", label: "Packet", abbr: "pkt" },
  { value: "box", label: "Box", abbr: "bx" },
  { value: "dozen", label: "Dozen", abbr: "doz" },
  { value: "tin", label: "Tin", abbr: "tn" },
  { value: "each", label: "Each", abbr: "ea" },
  { value: "strip", label: "Strip", abbr: "stp" },
  { value: "bottle", label: "Bottle", abbr: "btl" },
  { value: "tube", label: "Tube", abbr: "tb" },
  { value: "ampoule", label: "Ampoule", abbr: "amp" },
  { value: "vial", label: "Vial", abbr: "vl" },
  { value: "bag", label: "Bag", abbr: "bg" },
  { value: "roll", label: "Roll", abbr: "rl" },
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

const NO_PLURAL = new Set(["dozen", "each", "ml", "other"]);

/** "box" -> "boxes", "vial" -> "vials"; words like "each" and "dozen" stay as they are. */
export function pluralWord(word: string, count: number) {
  if (count === 1 || NO_PLURAL.has(word)) return word;
  if (/(x|s|ch|sh)$/.test(word)) return `${word}es`;
  return `${word}s`;
}

/** "12 boxes", "1 litre": the unit name, pluralised for counts other than 1. */
export function quantityWithUnit(quantity: number | string, unit?: string | null): string {
  const n = Number(quantity);
  return `${n} ${pluralWord(unitLabel(unit).toLowerCase(), n)}`;
}
