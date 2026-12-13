// src/app/api/products/route.ts
import { checkoutPrice } from "@/lib/price";
import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseServerClient";

export async function GET() {
  try {
    const supabase = getSupabaseAdmin();

    // Ambil data produk dari Supabase (yang aktif aja)
    const { data: products, error } = await supabase
      .from("products")
      .select("*")
      .eq("is_active", true)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("[API Products] Supabase Error:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Ubah format data (snake_case dari DB) jadi camelCase biar cocok sama Frontend lo
    const formattedProducts = products.map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description,
      price: checkoutPrice(p.price, p.discount_price),
      regularPrice: p.price,
      unitCount: p.unit_count,       // Konversi DB ke UI
      productType: p.product_type,   // Konversi DB ke UI
      imageUrl: p.image_url ?? null,
      discountPrice: p.discount_price,
      discountPercentage: p.discount_percentage,
      isActive: p.is_active,         // Konversi DB ke UI
      providerSku: p.provider_sku,
      createdAt: p.created_at,
    }));

    return NextResponse.json(formattedProducts);
    
  } catch (error) {
    console.error("[API Products] Internal Error:", error);
    return NextResponse.json({ error: "Terjadi kesalahan server" }, { status: 500 });
  }
}