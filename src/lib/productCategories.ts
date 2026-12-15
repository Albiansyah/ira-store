export const categoryLabels = {
  gmail: "Gmail",
  ebook: "E-book",
  template: "Template",
  ai: "Produk AI",
  ppob: "Pulsa & PPOB",
  app: "Aplikasi",
  smm: "SMM",
} as const;

export type CatalogCategory = keyof typeof categoryLabels;
export type ManagedProductType = CatalogCategory | "ai_subscription";

export function isManagedProductType(value: unknown): value is ManagedProductType {
  return typeof value === "string" && (value === "ai_subscription" || Object.hasOwn(categoryLabels, value));
}

// Fungsi Pendeteksi Game (Cek Kategori DB dulu, kalau kosong cek Nama Produk)
export const isGameCategory = (cat: string | null | undefined, name: string) => {
  if (cat?.toLowerCase() === "games") return true;
  const gameKeywords = ["diamond", "free fire", "mobile legends", "pubg", "genshin", "valorant", "voucher", "uc"];
  return gameKeywords.some(k => name.toLowerCase().includes(k));
};
