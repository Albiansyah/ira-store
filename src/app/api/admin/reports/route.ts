import { NextRequest, NextResponse } from "next/server";
import { adminCookie, hasAdminSession } from "@/lib/adminSession";
import { getSupabaseAdmin } from "@/lib/supabaseServerClient";
import { reportLabels } from "@/lib/storeInfo";

const pageSize = 25;
const fields = "id, name, email, phone, reason, status, created_at";

export async function GET(req: NextRequest) {
  if (!hasAdminSession(req.cookies.get(adminCookie)?.value)) return NextResponse.json({ error: "Masuk sebagai admin" }, { status: 401 });
  const page = Number(req.nextUrl.searchParams.get("page") ?? 0);
  if (!Number.isSafeInteger(page) || page < 0 || page > 10000) return NextResponse.json({ error: "Halaman laporan tidak valid" }, { status: 400 });
  const offset = page * pageSize;
  const { data, error } = await getSupabaseAdmin().from("support_reports").select(fields)
    .order("created_at", { ascending: false }).order("id").range(offset, offset + pageSize);
  if (error) return NextResponse.json({ error: "Laporan belum dapat dimuat. Periksa migrasi dukungan toko." }, { status: 503 });
  return NextResponse.json({ rows: data.slice(0, pageSize), more: data.length > pageSize });
}

export async function PATCH(req: NextRequest) {
  if (!hasAdminSession(req.cookies.get(adminCookie)?.value)) return NextResponse.json({ error: "Masuk sebagai admin" }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (typeof body?.id !== "string" || !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(body.id) ||
      typeof body.status !== "string" || !Object.hasOwn(reportLabels, body.status)) {
    return NextResponse.json({ error: "Status laporan tidak valid" }, { status: 400 });
  }
  const { data, error } = await getSupabaseAdmin().from("support_reports").update({ status: body.status })
    .eq("id", body.id).select(fields).maybeSingle();
  if (error || !data) return NextResponse.json({ error: "Status laporan belum tersimpan" }, { status: 409 });
  return NextResponse.json(data);
}
