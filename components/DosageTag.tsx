import { DOSAGE_OPTIONS } from "@/constants";

/** Small pill showing a medicine's dosage form (Syrup, Tab, IV...). Renders nothing when unset. */
export function DosageTag({ value }: { value?: string | null }) {
  if (!value) return null;
  const label = DOSAGE_OPTIONS.find((option) => option.value === value)?.label ?? value;
  return (
    <span className="inline-flex shrink-0 items-center rounded-full border border-cyan-300/35 bg-cyan-400/12 px-2 py-0.5 text-[0.62rem] font-bold uppercase leading-none tracking-wider text-cyan-100">
      {label}
    </span>
  );
}
