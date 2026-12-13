import type { ProductRow } from "./types";

interface CatalogProduct {
  id: string;
  name: string;
  description: string | null;
  productType: ProductRow["product_type"];
  price: number;
  regularPrice: number;
  unitCount: number;
  imageUrl: string | null;
  discountPrice: number | null;
  discountPercentage: number | null;
}

export async function loadCategory(type: ProductRow["product_type"], sort: "price" | "unit_count") {
  try {
    const response = await fetch("/api/products");
    if (!response.ok) throw new Error("Katalog belum bisa dimuat");
    const products: CatalogProduct[] = await response.json();
    const data: ProductRow[] = products.filter(product => product.productType === type).map(product => ({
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
      is_active: true,
    }));
    return { data: data.sort((left, right) => left[sort] - right[sort]), error: null };
  } catch (error) {
    return { data: [], error };
  }
}
