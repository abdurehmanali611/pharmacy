import { BellRing, Boxes, PackageOpen, ReceiptText, ShoppingCart } from "lucide-react";

import type { AppNavItem } from "@/components/chrome/AppShell";

export type PharmacistSectionKey = "dispenser" | "inventory" | "approvals" | "stocked_out" | "sold";

export const PHARMACIST_NAV: (AppNavItem & { key: PharmacistSectionKey })[] = [
  { key: "dispenser", label: "Dispenser", icon: ShoppingCart },
  { key: "inventory", label: "Inventory", icon: Boxes },
  { key: "approvals", label: "Approvals", icon: BellRing },
  { key: "stocked_out", label: "Stocked out", icon: PackageOpen },
  { key: "sold", label: "Sold", icon: ReceiptText },
];

export function getPharmacistPageMeta(selected: PharmacistSectionKey) {
  const item = PHARMACIST_NAV.find((nav) => nav.key === selected);
  return {
    title: item?.label ?? "Dispenser",
  };
}
