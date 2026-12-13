import { NextResponse } from "next/server";
import { reference } from "@/lib/borderpay";
import { fulfillVerifiedPayment } from "@/lib/orderFulfillment";
import { getSupabaseAdmin } from "@/lib/supabaseServerClient";

// Keep verification for orders created before the gateway cutover.
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const id = body?.order_id;
  if (typeof id !== "string" || !reference.test(id) || body.status !== "completed") {
    return NextResponse.json({ ok: true });
  }
  const project = process.env.PAKASIR_PROJECT_SLUG;
  const key = process.env.PAKASIR_API_KEY;
  if (!project || !key) return NextResponse.json({ error: "Legacy gateway unavailable" }, { status: 503 });
  try {
    const db = getSupabaseAdmin();
    const { data: order, error } = await db.from("orders").select("payment_reference").eq("id", id).maybeSingle();
    if (error) throw error;
    if (!order || order.payment_reference?.startsWith("borderpay:")) return NextResponse.json({ ok: true });
    const { data: items, error: itemsError } = await db.from("order_items").select("total_price").eq("order_id", id);
    if (itemsError) throw itemsError;
    const amount = items.reduce((sum, item) => sum + Number(item.total_price), 0);
    if (!Number.isSafeInteger(amount) || amount <= 0) return NextResponse.json({ ok: true });
    const url = new URL("https://app.pakasir.com/api/transactiondetail");
    url.search = new URLSearchParams({ project, api_key: key, amount: String(amount), order_id: id }).toString();
    const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(10000) });
    if (!response.ok) return NextResponse.json({ error: "Legacy verification unavailable" }, { status: 503 });
    const { transaction } = await response.json();
    if (transaction?.status !== "completed" || transaction.order_id !== id || Number(transaction.amount) !== amount ||
        !(await fulfillVerifiedPayment(id, amount, null))) {
      return NextResponse.json({ error: "Payment could not be verified" }, { status: 409 });
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Legacy payment processing failed" }, { status: 503 });
  }
}
