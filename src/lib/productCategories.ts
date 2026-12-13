export const categoryLabels = {
  gmail: "Gmail",
  ebook: "E-book",
  template: "Template",
  ai: "Produk AI",
  ppob: "Pulsa & PPOB",
  app: "Aplikasi",
} as const;

export type CatalogCategory = keyof typeof categoryLabels;
export type ManagedProductType = CatalogCategory | "ai_subscription";

export function isManagedProductType(value: unknown): value is ManagedProductType {
  return typeof value === "string" && (value === "ai_subscription" || Object.hasOwn(categoryLabels, value));
}
