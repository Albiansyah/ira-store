// src/app/api/products/route.ts
import { canBuyOffer } from "@/lib/digiflazzCatalog";
import { digiflazzConfigured, digiflazzMode } from "@/lib/digiflazz";
import { mode } from "@/lib/borderpay";
import { nicknameLookupConfigured } from "@/lib/digiflazzTargets";
import { parseTargetPolicy } from "@/lib/digitalTargets";
import { currentSmmPrice, getSmmSettings } from "@/lib/smmCatalog";
import { checkoutPrice } from "@/lib/price";
import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseServerClient";

export async function GET() {
  try {
    const supabase = getSupabaseAdmin();

    // Ambil data produk dari Supabase (yang aktif aja)
    const { data: products, error } = await supabase
      .from("products")
      .select("id, name, description, price, unit_count, product_type, image_url, discount_price, discount_percentage, is_active, category, created_at, digiflazz_policy, provider_catalog, provider_checked_at, smm_service_id, smm_offer, smm_pricing")
      .eq("is_active", true)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("[API Products] Supabase Error:", error);
      return NextResponse.json({ error: "Katalog belum bisa dimuat" }, { status: 503 });
    }

    // Ubah format data (snake_case dari DB) jadi camelCase biar cocok sama Frontend lo
    let digitalReady = false;
    let livePayments = false;
    try {
      const gatewayMode = mode();
      livePayments = gatewayMode === "live";
      digitalReady = digiflazzConfigured() && digiflazzMode() === gatewayMode &&
        (process.env.DIGIFLAZZ_TARGET_SECRET?.length ?? 0) >= 32;
    } catch {}
    const market = products.some(p => p.product_type === "smm") && livePayments ? await getSmmSettings().catch(() => null) : null;
    const formattedProducts = products.filter(p => {
      if (p.product_type === "smm") return currentSmmPrice(p, market) !== null;
      if (p.product_type !== "ppob") return true;
      const policy = parseTargetPolicy(p.digiflazz_policy);
      return digitalReady && canBuyOffer(p, checkoutPrice(p.price, p.discount_price)) &&
        (!["mlbb", "freefire"].includes(policy?.kind ?? "") || nicknameLookupConfigured());
    }).map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description,
      price: p.product_type === "smm" ? currentSmmPrice(p, market) : checkoutPrice(p.price, p.discount_price),
      smm: p.product_type === "smm" ? { min: p.smm_offer.min, max: p.smm_offer.max, domain: p.smm_pricing.domain } : undefined,
      regularPrice: p.product_type === "smm" ? currentSmmPrice(p, market) : p.price,
      unitCount: p.unit_count,       // Konversi DB ke UI
      productType: p.product_type,   // Konversi DB ke UI
      imageUrl: p.image_url ?? null,
      discountPrice: p.discount_price,
      discountPercentage: p.discount_percentage,
      isActive: p.is_active,         // Konversi DB ke UI
      category: p.category,
      targetKind: p.product_type === "ppob" ? parseTargetPolicy(p.digiflazz_policy)?.kind : undefined,
      createdAt: p.created_at,
    }));

    return NextResponse.json(formattedProducts);
    
  } catch (error) {
    console.error("[API Products] Internal Error:", error);
    return NextResponse.json({ error: "Terjadi kesalahan server" }, { status: 500 });
  }
}