import { NextRequest, NextResponse } from "next/server";
import { adminCookie, hasAdminSession } from "@/lib/adminSession";
import { getSmmBalance, getSmmOrder, indoSmmEnabled, normalizeSmmStatus } from "@/lib/indosmm";
import { currentSmmPrice, syncSmmCatalog } from "@/lib/smmCatalog";
import { smmDomains, type SmmPricing, type SmmSettings } from "@/lib/smmPricing";
import { getSupabaseAdmin } from "@/lib/supabaseServerClient";

function authorized(req: NextRequest) {
  return hasAdminSession(req.cookies.get(adminCookie)?.value);
}
const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function GET(req: NextRequest) {
  if (!authorized(req)) return fail("Masuk sebagai admin", 401);
  const db = getSupabaseAdmin();
  const search = (req.nextUrl.searchParams.get("q") ?? "").slice(0, 100);
  const offset = Math.max(0, Math.min(100000, Number(req.nextUrl.searchParams.get("offset")) || 0));
  const query = db.from("products").select("id,name,category,is_active,smm_service_id,smm_offer,smm_pricing,provider_checked_at", { count: "exact" })
    .eq("product_type", "smm").order("name").order("id").range(offset, offset + 49);
  if (search) {
    if (/^\d+$/.test(search)) query.eq("smm_service_id", search);
    else query.ilike("name", `%${search}%`);
  }
  const [catalog, market] = await Promise.all([query, db.from("smm_settings").select("currency,rupiah_rate").eq("id", 1).maybeSingle()]);
  if (catalog.error || market.error) return fail("Pengaturan SMM belum bisa dibuka. Periksa migrasi database.", 503);
  return NextResponse.json({ products: catalog.data, total: catalog.count, market: market.data, enabled: indoSmmEnabled() },
    { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(req: NextRequest) {
  if (!authorized(req)) return fail("Masuk sebagai admin", 401);
  const body = await req.json().catch(() => null);
  const db = getSupabaseAdmin();
  try {
    if (body?.action === "sync") return NextResponse.json(await syncSmmCatalog());
    if (body?.action === "bulkPreview" || body?.action === "bulkApply") {
      const apply = body.action === "bulkApply";
      if (typeof body.platform !== "string" || typeof body.search !== "string" ||
          typeof body.draftsOnly !== "boolean" || !["fixed", "markup"].includes(body.mode) ||
          !Number.isSafeInteger(body.value) ||
          (apply && (typeof body.preview !== "string" || !/^[a-f0-9]{32}$/.test(body.preview)))) {
        return fail("Periksa filter dan nilai harga massal");
      }
      const { data, error } = await db.rpc("bulk_smm_pricing", {
        platform_key: body.platform,
        search_text: body.search,
        drafts_only: body.draftsOnly,
        pricing_mode: body.mode,
        pricing_value: body.value,
        expected_preview: apply ? body.preview : null,
      });
      if (error?.code === "22023") return fail("Periksa filter dan nilai harga massal");
      if (error?.code === "PGRST202") return fail("Terapkan migrasi harga massal SMM terlebih dahulu.", 503);
      if (error || !data) return fail("Perubahan harga massal belum bisa diproses.", 503);
      if (data.error === "rate_required") return fail("Simpan kurs panel terlebih dahulu.", 409);
      if (data.error === "preview_changed") return fail("Data katalog berubah. Buat pratinjau baru sebelum menyimpan.", 409);
      return NextResponse.json(data, { headers: { "Cache-Control": "private, no-store" } });
    }
    if (body?.action === "settings") {
      const { currency } = await getSmmBalance();
      const rate = currency === "IDR" ? 1 : Number(body.rupiah_rate);
      if (!Number.isSafeInteger(rate) || rate < 1 || rate > 100000) return fail("Isi kurs rupiah per USD yang valid");
      const { error } = await db.from("smm_settings").upsert({ id: 1, currency, rupiah_rate: rate });
      if (error) throw error;
      return NextResponse.json({ currency, rupiah_rate: rate });
    }
    if (body?.action === "attach" && typeof body.itemId === "string" && body.confirmed === true &&
        typeof body.providerId === "string" && /^[1-9]\d{0,15}$/.test(body.providerId)) {
      const { data: job, error } = await db.from("smm_order_jobs")
        .select("quantity,currency").eq("order_item_id", body.itemId).eq("status", "review")
        .is("provider_order_id", null).not("submitted_at", "is", null).maybeSingle();
      if (error) throw error;
      if (!job) return fail("Pesanan tidak sedang menunggu pencocokan referensi", 409);
      const status = normalizeSmmStatus(await getSmmOrder(body.providerId), job.quantity, job.currency);
      if (!status) return fail("Referensi IndoSMM tidak dapat dikonfirmasi", 409);
      const { data: saved, error: writeError } = await db.from("smm_order_jobs").update({
        provider_order_id: body.providerId, status: "processing",
        next_check_at: new Date().toISOString(), message: "Referensi IndoSMM dicocokkan oleh admin.",
      }).eq("order_item_id", body.itemId).eq("status", "review").is("provider_order_id", null)
        .select("order_item_id").maybeSingle();
      if (writeError || !saved) return fail("Referensi sudah dipakai atau status pesanan berubah", 409);
      return NextResponse.json({ ok: true });
    }
    if (body?.action === "product" && typeof body.id === "string" && typeof body.active === "boolean") {
      const domain = body.domain;
      const name = typeof body.name === "string" ? body.name.trim() : "";
      const pricing: SmmPricing = { mode: body.mode, domain, fixed_price: Number(body.fixed_price), markup_bps: Number(body.markup_bps) };
      if (!name || name.length > 120 || !(smmDomains as readonly string[]).includes(domain) ||
          !["fixed", "markup"].includes(pricing.mode) || !Number.isSafeInteger(pricing.fixed_price) ||
          pricing.fixed_price < 0 || pricing.fixed_price > 100_000_000 ||
          !Number.isSafeInteger(pricing.markup_bps) || pricing.markup_bps < 0 || pricing.markup_bps > 100_000) {
        return fail("Periksa nama, platform, harga per 1.000, dan markup");
      }
      const [product, market] = await Promise.all([
        db.from("products").select("smm_service_id,smm_offer,provider_checked_at").eq("id", body.id).eq("product_type", "smm").maybeSingle(),
        db.from("smm_settings").select("currency,rupiah_rate").eq("id", 1).maybeSingle(),
      ]);
      if (product.error || market.error) throw product.error ?? market.error;
      if (!product.data) return fail("Layanan tidak ditemukan", 404);
      const price = currentSmmPrice({ ...product.data, smm_pricing: pricing }, market.data as SmmSettings | null);
      if (body.active && !price) return fail("Atur kurs, sinkronkan layanan, dan pastikan harga jual menutup modal");
      const { error } = await db.from("products").update({
        name, is_active: body.active, smm_pricing: pricing, ...(price ? { price } : {}),
      }).eq("id", body.id).eq("product_type", "smm");
      if (error) throw error;
      return NextResponse.json({ ok: true });
    }
    return fail("Pengaturan SMM tidak valid");
  } catch {
    return fail("IndoSMM belum bisa diproses. Periksa API key, akses panel, dan migrasi database.", 503);
  }
}
