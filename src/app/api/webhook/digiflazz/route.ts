import { NextRequest, NextResponse } from "next/server";
import { createHmac } from "node:crypto";
import { equalSecret } from "@/lib/adminSession";
import { receiveProviderResult } from "@/lib/digiflazzDelivery";
import { reconcilePayment } from "@/lib/orderFulfillment";

export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const secret = process.env.DIGIFLAZZ_WEBHOOK_SECRET;
  const signature = req.headers.get("x-hub-signature");
  if (!secret || !signature) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const rawBody = await req.text();
  const expected = "sha1=" + createHmac("sha1", secret).update(rawBody).digest("hex");
  if (!equalSecret(signature, expected)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { data } = JSON.parse(rawBody);
    if (typeof data?.ref_id !== "string" || !["Pending", "Sukses", "Gagal"].includes(data.status)) {
      return NextResponse.json({ ok: true });
    }
    const receipt = await receiveProviderResult(data.ref_id, data);
    if (receipt?.terminal) await reconcilePayment(receipt.orderId);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Status penyedia belum bisa diproses" }, { status: 503 });
  }
}
