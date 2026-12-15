import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { mode } from "@/lib/borderpay";
import { canBuyOffer } from "@/lib/digiflazzCatalog";
import { digiflazzConfigured, digiflazzMode } from "@/lib/digiflazz";
import { checkTarget, TargetError } from "@/lib/digiflazzTargets";
import { checkoutPrice } from "@/lib/price";
import { getSupabaseAdmin } from "@/lib/supabaseServerClient";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (typeof body?.productId !== "string" || !/^[\w.-]{1,64}$/.test(body.productId) ||
      typeof body.input !== "string" || body.input.length > 32 ||
      (body.zone !== undefined && (typeof body.zone !== "string" || body.zone.length > 8))) {
    return NextResponse.json({ error: "Tujuan tidak valid" }, { status: 400 });
  }
  try {
    if (!digiflazzConfigured() || digiflazzMode() !== mode()) {
      return NextResponse.json({ error: "Pengecekan tujuan belum tersedia" }, { status: 503 });
    }
    const db = getSupabaseAdmin();
    const { data: product, error } = await db.from("products")
      .select("id, provider_sku, digiflazz_policy, provider_catalog, provider_checked_at, price, discount_price")
      .eq("id", body.productId).eq("product_type", "ppob").eq("is_active", true).maybeSingle();
    if (error) throw error;
    if (!product || !canBuyOffer(product, checkoutPrice(product.price, product.discount_price))) {
      return NextResponse.json({ error: "Produk sedang tidak tersedia" }, { status: 409 });
    }
    const client = process.env.VERCEL
      ? req.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ?? "unknown"
      : "local-or-proxy";
    const limit = createHash("sha256").update(client + (process.env.DIGIFLAZZ_TARGET_SECRET ?? "")).digest("hex");
    const { data: allowed, error: limitError } = await db.rpc("allow_digiflazz_lookup", { client_key: limit });
    if (limitError) throw limitError;
    if (!allowed) return NextResponse.json({ error: "Terlalu banyak pengecekan. Coba lagi sebentar." }, { status: 429 });
    return NextResponse.json(await checkTarget(product, body.input, body.zone), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof TargetError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: "Tujuan belum bisa diperiksa" }, { status: 503 });
  }
}
