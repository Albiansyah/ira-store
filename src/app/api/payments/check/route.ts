import { NextResponse } from "next/server";
import { mode, readPayment, reference } from "@/lib/borderpay";
import { fulfillVerifiedPayment } from "@/lib/orderFulfillment";
import { signedInAccount } from "@/lib/accountIdentity";
import { getSupabaseAdmin } from "@/lib/supabaseServerClient";

export const maxDuration = 60;

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (typeof body?.orderId !== "string" || !reference.test(body.orderId)) {
    return NextResponse.json({ error: "Nomor pesanan tidak valid" }, { status: 400 });
  }
  try {
    const orderId = body.orderId;
    const db = getSupabaseAdmin();
    const { data, error } = await db.from("orders")
      .select("status, payment_reference, payment_state, payment_url, user_id").eq("id", orderId).maybeSingle();
    if (error) throw error;
    if (!data) return NextResponse.json({ error: "Pesanan tidak ditemukan" }, { status: 404 });
    if (data.status === "completed" || !data.payment_reference?.startsWith("borderpay:")) {
      return NextResponse.json({ status: data.status });
    }
    if (data.payment_reference !== `borderpay:${mode()}`) {
      return NextResponse.json({ status: data.payment_state ?? data.status });
    }

    const payment = await readPayment(orderId);
    if (payment?.status === "paid" && Number.isSafeInteger(payment.order_amount) && payment.order_amount > 0) {
      try {
        if (!await fulfillVerifiedPayment(orderId, payment.order_amount, data.payment_reference)) {
          throw new Error("Pembayaran tidak sesuai dengan pesanan");
        }
      } catch (error) {
        const { data: latest } = await db.from("orders").select("status").eq("id", orderId).single();
        if (latest?.status === "paid" || latest?.status === "completed") {
          return NextResponse.json({ status: latest.status });
        }
        throw error;
      }
      const { data: latest, error: statusError } = await db.from("orders").select("status").eq("id", orderId).single();
      if (statusError) throw statusError;
      return NextResponse.json({ status: latest.status });
    }

    if (data.status === "pending" && (payment?.status === "failed" || payment?.status === "expired")) {
      const { data: terminal, error: writeError } = await db.from("orders")
        .update({ payment_state: payment.status, reservation_expires_at: new Date().toISOString() })
        .eq("id", orderId).eq("status", "pending").select("id").maybeSingle();
      if (writeError) throw writeError;
      if (terminal) return NextResponse.json({ status: payment.status });
    }

    let paymentUrl: string | undefined;
    if (data.status === "pending" && payment?.status === "pending" && data.payment_url) {
      const account = await signedInAccount(req);
      if (account && account.userId === data.user_id) paymentUrl = data.payment_url;
    }
    return NextResponse.json({ status: data.payment_state ?? data.status, paymentUrl });
  } catch {
    return NextResponse.json({ error: "Status pesanan belum dapat dimuat" }, { status: 503 });
  }
}
