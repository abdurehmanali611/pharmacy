export type DrugCategoryOption = {
  id: number;
  name: string;
  /**
   * Stable key stored in DB / sent to API.
   * Keep this unchanged once data exists.
   */
  value: string;
};

export const DOSAGE_OPTIONS = [
  { value: "suspension", label: "Suspension" },
  { value: "syrup", label: "Syrup" },
  { value: "injection", label: "Injection" },
  { value: "tab", label: "Tab" },
  { value: "capsule", label: "Capsule" },
  { value: "im", label: "IM" },
  { value: "iv", label: "IV" },
  { value: "cream", label: "Cream" },
  { value: "ointment", label: "Ointment" },
  { value: "po", label: "PO" },
  { value: "pr", label: "PR" },
  { value: "pv", label: "PV" },
];

export const DRUG_CATEGORIES: DrugCategoryOption[] = [
  { id: 1, name: "Vitamins & Minerals", value: "vitamins_minerals" },
  { id: 2, name: "Anti-helminthic", value: "anti_helminthic" },
  { id: 3, name: "CVS Drugs", value: "cvs_drugs" },
  { id: 4, name: "Antibiotics Drugs", value: "antibiotics" },
  { id: 5, name: "GIT Drugs", value: "git_drugs" },
  { id: 6, name: "Analgesics Drugs", value: "analgesics" },
  { id: 7, name: "Hormonal Drugs", value: "hormonal" },
  { id: 8, name: "Ophthalmology Drugs", value: "ophthalmology" },
  { id: 9, name: "Anti-Fungal Drugs", value: "anti_fungal" },
  { id: 10, name: "Dermatology Drugs", value: "dermatology" },
  { id: 11, name: "Cosmetics", value: "cosmetics" },
  { id: 12, name: "Anti-pain", value: "anti_pain" },
  { id: 13, name: "Hypertensive & Diabetics", value: "hypertensive_diabetics" },
  { id: 14, name: "CardioVascular Drugs", value: "cardiovascular" },
  { id: 15, name: "Medical Supplies & Equipments", value: "medical_supplies" },
  { id: 16, name: "CNS Drugs", value: "cns_drugs" },
  { id: 17, name: "Respiratory Drugs", value: "respiratory" },
  { id: 18, name: "Sanitary Pad", value: "sanitary_pad" },
];
