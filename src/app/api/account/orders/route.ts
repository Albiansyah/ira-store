import { NextResponse } from "next/server";
import { signedInAccount } from "@/lib/accountIdentity";

export async function GET(req: Request) {
  const account = await signedInAccount(req);
  if (!account) return NextResponse.json({ error: "Masuk untuk melihat pesanan" }, { status: 401 });
  const { data, error } = await account.db.from("orders")
    .select("id, status, payment_state, created_at, order_items(id, quantity, total_price, target_data, provider_sku_snapshot, provider_status, provider_message, provider_nickname, provider_review, products(name, product_type), smm_order_jobs(status, remains, message), order_deliveries(id, delivery_type, username, password, api_key, file_url, text_content, expires_at))")
    .eq("user_id", account.userId).order("created_at", { ascending: false });
  if (error) return NextResponse.json({ error: "Pesanan belum bisa dimuat" }, { status: 503 });
  return NextResponse.json(data.map(order => ({ ...order, status: order.status === "pending" ? order.payment_state ?? order.status : order.status })), { headers: { "Cache-Control": "private, no-store" } });
}
