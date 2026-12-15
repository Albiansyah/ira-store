import type { TargetCheck } from "./digitalTargets";

// src/lib/types.ts

export type OrderStatus = "pending" | "paid" | "completed" | "cancelled";

export type ProductType = "gmail" | "ebook" | "app" | "template" | "ppob" | "ai" | "ai_subscription" | "smm";

export interface CartItemInput {
  productId: string;
  quantity: number;
}

export interface ProductRow {
  id: string;
  name: string;
  target_data?: string | null;
  targetCheck?: TargetCheck;
  smmQuantity?: number;
  slug?: string; 
  description?: string; 
  price: number;
  regular_price?: number;
  discount_price?: number | null;
  discount_percentage?: number | null;
  unit_count: number;
  is_active: boolean;
  product_type: ProductType; 
  image_url?: string | null;
  file_url?: string | null; 
  created_at?: string; 
  updated_at?: string; 
}

export interface AccountStockRow {
  id: string;
  username: string;
  password: string;
  meta: any;
  is_used: boolean;
  assigned_order_item_id: string | null;
}

export interface OrderItemRow {
  id: string;
  product_id: string;
  quantity: number;
  effective_unit_count: number;
}