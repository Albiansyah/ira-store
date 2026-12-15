import { NextRequest, NextResponse } from "next/server";
import { adminCookie, hasAdminSession } from "@/lib/adminSession";
import { reference } from "@/lib/borderpay";
import { reconcilePayment } from "@/lib/orderFulfillment";

export async function POST(req: NextRequest) {
  if (!hasAdminSession(req.cookies.get(adminCookie)?.value)) return NextResponse.json({ error: "Masuk sebagai admin" }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (typeof body?.orderId !== "string" || !reference.test(body.orderId)) {
    return NextResponse.json({ error: "Nomor pesanan tidak valid" }, { status: 400 });
  }
  try {
    return await reconcilePayment(body.orderId)
      ? NextResponse.json({ success: true })
      : NextResponse.json({ error: "Pembayaran Border Pay belum terverifikasi" }, { status: 409 });
  } catch {
    return NextResponse.json({ error: "Pesanan belum bisa diproses" }, { status: 503 });
  }
}
