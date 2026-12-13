import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { mode, reference, slug } from "@/lib/borderpay";
import { reconcilePayment } from "@/lib/orderFulfillment";

export async function POST(req: Request) {
  const expected = Buffer.from(process.env.BORDERPAY_WEBHOOK_TOKEN ?? "");
  const token = Buffer.from(req.headers.get("x-borderpay-token") ?? "");
  if (!expected.length || token.length !== expected.length || !timingSafeEqual(token, expected)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await req.json().catch(() => null);
  const data = body?.data;
  if (body?.event !== "payment.paid" || data?.status !== "paid") return NextResponse.json({ ok: true });
  try {
    if (data.slug !== slug || req.headers.get("x-borderpay-mode") !== mode() ||
        typeof data.reference_id !== "string" || !reference.test(data.reference_id)) {
      return NextResponse.json({ error: "Invalid event" }, { status: 400 });
    }
    return await reconcilePayment(data.reference_id)
      ? NextResponse.json({ ok: true })
      : NextResponse.json({ error: "Payment could not be verified" }, { status: 409 });
  } catch (error) {
    console.error("Border Pay fulfillment failed", error instanceof Error ? error.message : "Database error");
    return NextResponse.json({ error: "Payment processing failed" }, { status: 503 });
  }
}
