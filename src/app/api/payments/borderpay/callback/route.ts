import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { mode, readPayment, reference, slug } from "@/lib/borderpay";
import { getSupabaseAdmin } from "@/lib/supabaseServerClient";
import { reconcilePayment } from "@/lib/orderFulfillment";

export const maxDuration = 60;

export async function POST(req: Request) {
  const expected = Buffer.from(process.env.BORDERPAY_WEBHOOK_TOKEN ?? "");
  const token = Buffer.from(req.headers.get("x-borderpay-token") ?? "");
  if (!expected.length || token.length !== expected.length || !timingSafeEqual(token, expected)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await req.json().catch(() => null);
  const data = body?.data;
  const event = req.headers.get("x-borderpay-event") ?? body?.event;
  if (!["payment.paid", "payment.expired", "payment.failed"].includes(event)) return NextResponse.json({ ok: true });
  try {
    if (data?.slug !== slug || req.headers.get("x-borderpay-mode") !== mode() ||
        typeof data.reference_id !== "string" || !reference.test(data.reference_id)) {
      return NextResponse.json({ error: "Invalid event" }, { status: 400 });
    }
    if (event !== "payment.paid") {
      const payment = await readPayment(data.reference_id);
      if (payment?.status === "expired" || payment?.status === "failed") {
        const { error } = await getSupabaseAdmin().from("orders")
          .update({ payment_state: payment.status, reservation_expires_at: new Date().toISOString() })
          .eq("id", data.reference_id).eq("status", "pending").eq("payment_reference", `borderpay:${mode()}`);
        if (error) throw error;
      }
      return NextResponse.json({ ok: true });
    }
    if (data.status !== "paid") return NextResponse.json({ error: "Invalid event" }, { status: 400 });
    return await reconcilePayment(data.reference_id)
      ? NextResponse.json({ ok: true })
      : NextResponse.json({ error: "Payment could not be verified" }, { status: 409 });
  } catch (error) {
    console.error("Border Pay fulfillment failed", error instanceof Error ? error.message : "Database error");
    return NextResponse.json({ error: "Payment processing failed" }, { status: 503 });
  }
}
