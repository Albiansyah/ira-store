import { NextResponse } from "next/server";
import { reference } from "@/lib/borderpay";
import { getSupabaseAdmin } from "@/lib/supabaseServerClient";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (typeof body?.orderId !== "string" || !reference.test(body.orderId)) {
    return NextResponse.json({ error: "Nomor pesanan tidak valid" }, { status: 400 });
  }
  try {
    const { data, error } = await getSupabaseAdmin().from("orders").select("status").eq("id", body.orderId).maybeSingle();
    if (error) throw error;
    if (!data) return NextResponse.json({ error: "Pesanan tidak ditemukan" }, { status: 404 });
    return NextResponse.json({ status: data.status });
  } catch {
    return NextResponse.json({ error: "Status pesanan belum dapat dimuat" }, { status: 503 });
  }
}
