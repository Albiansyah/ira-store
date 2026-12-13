import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseServerClient";
import crypto from "crypto";

const WEBHOOK_SECRET = process.env.DIGIFLAZZ_WEBHOOK_SECRET!;

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const signature = req.headers.get("X-Hub-Signature");

  // Validasi Signature (Wajib untuk Production)
  if (WEBHOOK_SECRET) {
    if (!signature) return NextResponse.json({ error: "Missing signature" }, { status: 401 });
    const expectedSignature = "sha1=" + crypto.createHmac("sha1", WEBHOOK_SECRET).update(rawBody).digest("hex");
    if (signature !== expectedSignature) return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  try {
    const payload = JSON.parse(rawBody);
    const data = payload.data;

    if (!data.ref_id) return NextResponse.json({ ok: true });

    const db = getSupabaseAdmin();
    
    // 1. Cari order_item berdasarkan provider_order_id (ref_id)
    const { data: orderItem, error: findError } = await db
      .from("order_items")
      .select("id")
      .eq("provider_order_id", data.ref_id)
      .maybeSingle();

    if (findError || !orderItem) {
      console.error("Webhook: Order item tidak ditemukan untuk ref_id:", data.ref_id);
      return NextResponse.json({ ok: true });
    }

    // 2. Update status di order_items
    await db.from("order_items").update({
      provider_status: data.status,
    }).eq("id", orderItem.id);

    // 3. Update isi pesan di order_deliveries agar user bisa lihat SN / pesan gagal
    let textContent = "";
    if (data.status === "Sukses") {
      textContent = `Transaksi Sukses.\nSN: ${data.sn || "-"}\nPesan: ${data.message}`;
    } else if (data.status === "Gagal") {
      textContent = `Transaksi Gagal.\nPesan: ${data.message}. Silakan hubungi admin untuk refund.`;
    } else {
      textContent = `Transaksi Pending.\nPesan: ${data.message}`;
    }

    await db.from("order_deliveries").update({
      text_content: textContent
    }).eq("order_item_id", orderItem.id);

    // (Opsional) Jika semua item di order ini sudah selesai/gagal, ubah status order utama.
    return NextResponse.json({ ok: true });

  } catch (error) {
    console.error("Webhook processing error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}