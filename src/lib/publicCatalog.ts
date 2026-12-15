import type { SmmPublic } from "./smmPricing";
import type { TargetKind } from "./digitalTargets";
import type { ProductRow } from "./types";

export interface CatalogProduct {
  id: string;
  name: string;
  description: string | null;
  targetKind?: TargetKind;
  smm?: SmmPublic;
  category?: string | null;
  isActive: boolean;
  createdAt?: string;
  productType: ProductRow["product_type"];
  price: number;
  regularPrice: number;
  unitCount: number;
  imageUrl: string | null;
  discountPrice: number | null;
  discountPercentage: number | null;
}

export function toProductRow(product: CatalogProduct, targetData?: string): ProductRow {
  return {
    id: product.id,
    name: product.name,
    description: product.description ?? undefined,
    product_type: product.productType,
    price: product.price,
    regular_price: product.regularPrice,
    unit_count: product.unitCount,
    image_url: product.imageUrl,
    discount_price: product.discountPrice,
    discount_percentage: product.discountPercentage,
    is_active: product.isActive,
    target_data: targetData ?? null,
  };
}

export function notifyCatalogChanged() {
  if (typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel("istore-catalog");
  channel.postMessage("refresh");
  channel.close();
}

export async function loadCategory(type: ProductRow["product_type"], sort: "price" | "unit_count") {
  try {
    const response = await fetch("/api/products", { cache: "no-store" });
    if (!response.ok) throw new Error("Katalog belum bisa dimuat");
    const products: CatalogProduct[] = await response.json();
    const data = products.filter(product => product.productType === type).map(product => toProductRow(product));
    return { data: data.sort((left, right) => left[sort] - right[sort]), error: null };
  } catch (error) {
    return { data: [], error };
  }
}
