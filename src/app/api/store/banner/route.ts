import { NextRequest, NextResponse } from "next/server";
import { adminCookie, hasAdminSession } from "@/lib/adminSession";
import { getSupabaseAdmin } from "@/lib/supabaseServerClient";
import { defaultBanner } from "@/lib/storeInfo";

const fields = "kind, title, detail, ends_at, active";

export async function GET(req: NextRequest) {
  const admin = hasAdminSession(req.cookies.get(adminCookie)?.value);
  const { data, error } = await getSupabaseAdmin().from("store_banner").select(fields).eq("id", 1).maybeSingle();
  if (error && admin && req.nextUrl.searchParams.get("edit") === "1") {
    return NextResponse.json({ error: "Pengaturan banner belum tersedia. Periksa migrasi dukungan toko." }, { status: 503 });
  }
  return NextResponse.json(data ?? defaultBanner);
}

export async function PUT(req: NextRequest) {
  if (!hasAdminSession(req.cookies.get(adminCookie)?.value)) return NextResponse.json({ error: "Masuk sebagai admin" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const title = typeof body?.title === "string" ? body.title.trim() : "";
  const detail = typeof body?.detail === "string" ? body.detail.trim() : "";
  const ends = typeof body?.ends_at === "string" ? Date.parse(body.ends_at) : NaN;
  if (!["community", "flash_sale"].includes(body?.kind) || title.length < 3 || title.length > 100 || detail.length > 240 ||
      (body.kind === "flash_sale" && (!Number.isFinite(ends) || (body.active && ends <= Date.now())))) {
    return NextResponse.json({ error: "Isi judul dan jadwal banner yang valid" }, { status: 400 });
  }
  const values = { id: 1, kind: body.kind, title, detail, active: body.active === true, ends_at: body.kind === "flash_sale" ? new Date(ends).toISOString() : null };
  const { data, error } = await getSupabaseAdmin().from("store_banner").upsert(values).select(fields).single();
  if (error) return NextResponse.json({ error: "Banner belum tersimpan" }, { status: 503 });
  return NextResponse.json(data);
}
