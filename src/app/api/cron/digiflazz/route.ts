import { NextRequest, NextResponse } from "next/server";
import { adminCookie, hasAdminSession, equalSecret } from "@/lib/adminSession";
import { syncDigiflazzCatalog } from "@/lib/digiflazzCatalog";
import { getSupabaseAdmin } from "@/lib/supabaseServerClient";
import { mode, readPayment } from "@/lib/borderpay";
import { fulfillVerifiedPayment, reconcilePayment } from "@/lib/orderFulfillment";

export const maxDuration = 60;

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !equalSecret(req.headers.get("authorization") ?? "", "Bearer " + secret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    if (req.nextUrl.searchParams.get("task") === "catalog") {
      return NextResponse.json({ synced: await syncDigiflazzCatalog() });
    }
    const db = getSupabaseAdmin();
    const marker = `borderpay:${mode()}`;
    const [deliveries, payments] = await Promise.all([
      db.rpc("due_digiflazz_orders"),
      db.rpc("claim_due_digiflazz_payments", { gateway_marker: marker }),
    ]);
    if (deliveries.error || payments.error) throw deliveries.error ?? payments.error;

    const paymentJobs = (payments.data as { order_id: string }[]).map(async ({ order_id }) => {
      const payment = await readPayment(order_id);
      if (payment?.status === "paid") {
        return Number.isSafeInteger(payment.order_amount) && payment.order_amount > 0 &&
          await fulfillVerifiedPayment(order_id, payment.order_amount, marker);
      }
      if (payment?.status === "expired" || payment?.status === "failed") {
        const { error } = await db.from("orders").update({
          payment_state: payment.status, reservation_expires_at: new Date().toISOString(),
        }).eq("id", order_id).eq("status", "pending");
        if (error) throw error;
      }
      return true;
    });
    const results = await Promise.allSettled([
      ...(deliveries.data as { order_id: string }[]).map(order => reconcilePayment(order.order_id)),
      ...paymentJobs,
    ]);
    const errors = results.filter(result => result.status === "rejected" || !result.value).length;
    return NextResponse.json({ checked: results.length, errors }, { status: errors ? 503 : 200 });
  } catch {
    return NextResponse.json({ error: "Job Digiflazz belum bisa dijalankan" }, { status: 503 });
  }
}

export async function POST(req: NextRequest) {
  if (!hasAdminSession(req.cookies.get(adminCookie)?.value)) {
    return NextResponse.json({ error: "Masuk sebagai admin" }, { status: 401 });
  }
  const body = await req.json().catch(() => null);
  if (typeof body?.orderId !== "string" || !/^[\w.-]{1,64}$/.test(body.orderId)) {
    return NextResponse.json({ error: "Kode pesanan tidak valid" }, { status: 400 });
  }
  try {
    const verified = await reconcilePayment(body.orderId);
    return verified ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Pembayaran belum terverifikasi" }, { status: 409 });
  } catch {
    return NextResponse.json({ error: "Status penyedia belum bisa diperbarui" }, { status: 503 });
  }
}
