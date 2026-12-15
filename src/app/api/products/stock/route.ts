import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseServerClient";

export async function GET() {
  const { data: count, error } = await getSupabaseAdmin().rpc("available_account_stock");
  if (error) return NextResponse.json({ error: "Stok belum bisa dimuat" }, { status: 503 });
  return NextResponse.json({ count }, { headers: { "Cache-Control": "public, max-age=0, s-maxage=10" } });
}
