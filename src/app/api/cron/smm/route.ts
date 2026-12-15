import { NextRequest, NextResponse } from "next/server";
import { equalSecret } from "@/lib/adminSession";
import { mode, readPayment } from "@/lib/borderpay";
import { indoSmmEnabled } from "@/lib/indosmm";
import { syncSmmCatalog } from "@/lib/smmCatalog";
import { fulfillVerifiedPayment, reconcilePayment } from "@/lib/orderFulfillment";
import { getSupabaseAdmin } from "@/lib/supabaseServerClient";

export const maxDuration = 60;

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !equalSecret(req.headers.get("authorization") ?? "", "Bearer " + secret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    if (req.nextUrl.searchParams.get("task") === "catalog") return NextResponse.json(await syncSmmCatalog());
    if (!indoSmmEnabled() || mode() !== "live") return NextResponse.json({ checked: 0, paused: true });
    const db = getSupabaseAdmin();
    const [deliveries, payments] = await Promise.all([db.rpc("due_smm_orders"), db.rpc("claim_due_smm_payments")]);
    if (deliveries.error || payments.error) throw deliveries.error ?? payments.error;
    const results = await Promise.allSettled([
      ...(deliveries.data as { order_id: string }[]).map(row => reconcilePayment(row.order_id)),
      ...(payments.data as { order_id: string }[]).map(async row => {
        const payment = await readPayment(row.order_id);
        if (payment?.status === "paid" && Number.isSafeInteger(payment.order_amount) && payment.order_amount > 0) {
          return fulfillVerifiedPayment(row.order_id, payment.order_amount, "borderpay:live");
        }
        if (payment?.status === "failed" || payment?.status === "expired") {
          const { error } = await db.from("orders").update({
            payment_state: payment.status, reservation_expires_at: new Date().toISOString(),
          }).eq("id", row.order_id).eq("status", "pending");
          if (error) throw error;
        }
        return true;
      }),
    ]);
    const errors = results.filter(result => result.status === "rejected" || !result.value).length;
    return NextResponse.json({ checked: results.length, errors }, { status: errors ? 503 : 200 });
  } catch {
    return NextResponse.json({ error: "Job IndoSMM belum bisa dijalankan" }, { status: 503 });
  }
}
