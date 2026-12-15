import { NextRequest, NextResponse } from "next/server";
import { adminCookie, hasAdminSession } from "@/lib/adminSession";
import { getSupabaseAdmin } from "@/lib/supabaseServerClient";

export async function GET(req: NextRequest) {
  if (!hasAdminSession(req.cookies.get(adminCookie)?.value)) {
    return NextResponse.json({ error: "Masuk sebagai admin" }, { status: 401 });
  }
  const db = getSupabaseAdmin();
  const id = req.nextUrl.searchParams.get("id");
  const result = id
    ? await db.from("orders").select("id, buyer_email, buyer_phone, status, payment_reference, created_at, order_items(id, quantity, effective_unit_count, unit_price, total_price, target_data, provider_sku_snapshot, provider_target, provider_order_id, provider_nickname, provider_status, provider_review, provider_attempts, provider_next_check_at, products(name, unit_count, product_type), smm_order_jobs(status, remains, message, service_id, provider_order_id, submitted_at))").eq("id", id).maybeSingle()
    : await db.from("orders").select("id, buyer_email, buyer_phone, status, created_at, order_items(total_price)").order("created_at", { ascending: false });
  if (result.error) return NextResponse.json({ error: "Pesanan belum bisa dimuat" }, { status: 503 });
  if (!result.data) return NextResponse.json({ error: "Pesanan tidak ditemukan" }, { status: 404 });
  return NextResponse.json(result.data, { headers: { "Cache-Control": "private, no-store" } });
}
