import { NextRequest, NextResponse } from "next/server";
import { adminCookie, hasAdminSession } from "@/lib/adminSession";
import { getSupabaseAdmin } from "@/lib/supabaseServerClient";

export async function POST(req: NextRequest) {
  if (!hasAdminSession(req.cookies.get(adminCookie)?.value)) return NextResponse.json({ error: "Masuk sebagai admin" }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (typeof body?.status !== "boolean") return NextResponse.json({ error: "Status maintenance tidak valid" }, { status: 400 });
  const { error } = await getSupabaseAdmin().from("app_settings").upsert({ key: "maintenance_mode", value: body.status });
  if (error) return NextResponse.json({ error: "Status maintenance belum tersimpan" }, { status: 503 });
  return NextResponse.json({ success: true });
}
