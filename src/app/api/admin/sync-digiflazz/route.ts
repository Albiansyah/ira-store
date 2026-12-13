import { NextRequest, NextResponse } from "next/server";
import { getPriceList } from "@/lib/digiflazz";
import { getSupabaseAdmin } from "@/lib/supabaseServerClient";
import { adminCookie, hasAdminSession } from "@/lib/adminSession";

export async function POST(req: NextRequest) {
  // 1. Validasi Admin
  if (!hasAdminSession(req.cookies.get(adminCookie)?.value)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // 2. Ambil data dari Digiflazz
    const products = await getPriceList();
    
    // 3. Filter produk yang aktif
    const activeProducts = products.filter((p: any) => p.seller_status === "normal" && p.buyer_product_status === true);

    // 4. Siapkan data untuk Supabase (SESUAIKAN DENGAN SKEMA DATABASE KAMU)
    const upsertData = activeProducts.map((p: any) => ({
      name: p.product_name,
      price: p.price, 
      provider_sku: p.buyer_sku_code,
      product_type: "ppob", 
      is_active: true,
      description: p.desc || null,
      unit_count: 1, // Wajib diisi sesuai skema kamu
      // category dihapus karena tidak ada di skema tabel products kamu
    }));

    const db = getSupabaseAdmin();
    
    // 5. Upsert ke Supabase
    const { error } = await db.from("products").upsert(upsertData, {
      onConflict: "provider_sku",
    });

    if (error) {
      // Tangkap error dari Supabase dan tampilkan
      console.error("Supabase Upsert Error:", error);
      throw new Error(`Database Error: ${error.message} (Code: ${error.code})`);
    }

    return NextResponse.json({ message: "Sinkronisasi berhasil", count: upsertData.length });
    
  } catch (error: any) {
    console.error("Sync Digiflazz Error:", error.message);
    
    // KEMBALIKAN PESAN ERROR ASLI KE FRONTEND
    return NextResponse.json({ 
      error: error.message || "Terjadi kesalahan sistem saat sinkronisasi" 
    }, { status: 500 });
  }
}