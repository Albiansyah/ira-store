import { NextRequest, NextResponse } from "next/server";
import { adminCookie, hasAdminSession } from "@/lib/adminSession";
import { recommendationCategories, recommendationSources } from "@/lib/cartRecommendations";
import { getSupabaseAdmin } from "@/lib/supabaseServerClient";

const fields = "source,title,detail,category,product_id,active";
const noStore = { headers: { "Cache-Control": "no-store" } };

export async function GET(req: NextRequest) {
  const editing = req.nextUrl.searchParams.get("edit") === "1";
  if (editing && !hasAdminSession(req.cookies.get(adminCookie)?.value)) {
    return NextResponse.json({ error: "Masuk sebagai admin" }, { status: 401 });
  }
  const db = getSupabaseAdmin();
  const query = db.from("cart_recommendations").select(fields).order("source");
  const { data, error } = await (editing ? query : query.eq("active", true));
  if (error && editing) return NextResponse.json({ error: "Pengaturan rekomendasi belum bisa dimuat. Periksa migrasi database." }, { status: 503 });
  return NextResponse.json(data ?? [], noStore);
}

export async function PUT(req: NextRequest) {
  if (!hasAdminSession(req.cookies.get(adminCookie)?.value)) {
    return NextResponse.json({ error: "Masuk sebagai admin" }, { status: 401 });
  }
  const body = await req.json().catch(() => null);
  const source = body?.source;
  const title = typeof body?.title === "string" ? body.title.trim() : "";
  const detail = typeof body?.detail === "string" ? body.detail.trim() : "";
  const category = body?.category || null;
  const productId = body?.product_id || null;
  if (typeof source !== "string" || !Object.hasOwn(recommendationSources, source) ||
      title.length < 3 || title.length > 120 || detail.length > 240 || typeof body?.active !== "boolean" ||
      Boolean(category) === Boolean(productId) ||
      (category && (typeof category !== "string" || !Object.hasOwn(recommendationCategories, category))) ||
      (productId && (typeof productId !== "string" || !/^[a-f0-9-]{36}$/i.test(productId)))) {
    return NextResponse.json({ error: "Periksa judul dan tujuan rekomendasi" }, { status: 400 });
  }
  const db = getSupabaseAdmin();
  if (productId && body.active) {
    const { data, error } = await db.from("products").select("id").eq("id", productId).eq("is_active", true).maybeSingle();
    if (error || !data) return NextResponse.json({ error: "Pilih produk tujuan yang masih aktif" }, { status: 400 });
  }
  const { data, error } = await db.from("cart_recommendations").upsert({
    source, title, detail, category, product_id: productId, active: body.active,
  }).select(fields).single();
  if (error) return NextResponse.json({ error: "Rekomendasi belum tersimpan" }, { status: 503 });
  return NextResponse.json(data, noStore);
}
