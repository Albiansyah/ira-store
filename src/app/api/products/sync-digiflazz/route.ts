import { NextRequest, NextResponse } from "next/server";
import { getPriceList } from "@/lib/digiflazz";
import { getSupabaseAdmin } from "@/lib/supabaseServerClient";
import { adminCookie, hasAdminSession } from "@/lib/adminSession";

export async function POST(req: NextRequest) {
  if (!hasAdminSession(req.cookies.get(adminCookie)?.value)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const rawProducts = await getPriceList();

    if (!Array.isArray(rawProducts)) {
      throw new Error(`Respon Digiflazz tidak valid: ${JSON.stringify(rawProducts)}`);
    }

    const allowedBrands = ["TELKOMSEL", "INDOSAT", "DANA", "GOPAY", "OVO"];
    
    const filteredProducts = rawProducts.filter((p: any) => {
      const isAllowedBrand = allowedBrands.includes(p.brand?.toUpperCase());
      const isGame = p.category?.toLowerCase() === "games";
      return (isAllowedBrand || isGame) && p.buyer_product_status === true;
    });

    if (filteredProducts.length === 0) {
      return NextResponse.json({ message: "Tidak ada produk yang cocok.", count: 0 });
    }

    // ⬇️ INI BAGIAN YANG DIPERBAIKI ⬇️
    const upsertData = filteredProducts.map((p: any) => ({
      name: p.product_name,
      description: p.desc || `Produk ${p.brand} - ${p.category}`, 
      price: p.price, 
      provider_sku: p.buyer_sku_code,
      product_type: "ppob", 
      category: p.category, // <-- WAJIB DITAMBAHKAN AGAR MASUK KE DATABASE
      is_active: true,
      unit_count: 1, 
    }));

    const db = getSupabaseAdmin();
    const { error } = await db.from("products").upsert(upsertData, {
      onConflict: "provider_sku", 
    });

    if (error) throw new Error(`Database Error: ${error.message}`);

    return NextResponse.json({ message: "Sinkronisasi berhasil", count: upsertData.length });

  } catch (error: any) {
    console.error("🔴 [SYNC ERROR]:", error.message);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}