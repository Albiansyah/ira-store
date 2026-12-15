import { categoryLabels } from "./productCategories";

export const recommendationCategories = { ...categoryLabels, ai_subscription: "Langganan AI", games: "Voucher Game" };
export const recommendationSources = { "*": "Semua produk", ...recommendationCategories };

export interface Recommendation {
  source: string;
  title: string;
  detail: string;
  category: string | null;
  product_id: string | null;
  active: boolean;
}
