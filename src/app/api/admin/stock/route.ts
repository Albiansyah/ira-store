import { NextRequest, NextResponse } from "next/server";
import { adminCookie, hasAdminSession } from "@/lib/adminSession";
import { getSupabaseAdmin } from "@/lib/supabaseServerClient";

export async function GET(req: NextRequest) {
  if (!hasAdminSession(req.cookies.get(adminCookie)?.value)) {
    return NextResponse.json({ error: "Masuk sebagai admin" }, { status: 401 });
  }
  const { data, error } = await getSupabaseAdmin().from("accounts_stock")
    .select("id, username, password, is_used, created_at").order("created_at", { ascending: false });
  if (error) return NextResponse.json({ error: "Stok belum bisa dimuat" }, { status: 503 });
  return NextResponse.json(data, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(req: NextRequest) {
  if (!hasAdminSession(req.cookies.get(adminCookie)?.value)) {
    return NextResponse.json({ error: "Masuk sebagai admin" }, { status: 401 });
  }
  const input = await req.json().catch(() => null);
  const db = getSupabaseAdmin();
  const stock = db.from("accounts_stock");
  const invalid = () => NextResponse.json({ error: "Data stok tidak valid" }, { status: 400 });
  const credentials = (value: unknown): value is { username: string; password: string } =>
    typeof value === "object" && value !== null &&
    "username" in value && typeof value.username === "string" && Boolean(value.username.trim()) &&
    "password" in value && typeof value.password === "string" && Boolean(value.password.trim());
  const id = /^[a-f0-9-]{36}$/i;
  if (input?.action === "add" && Array.isArray(input.accounts) && input.accounts.length > 0 && input.accounts.every(credentials)) {
    const { error } = await stock.insert(input.accounts.map(({ username, password }: { username: string; password: string }) => ({ username, password, is_used: false })));
    return error ? NextResponse.json({ error: "Stok gagal ditambahkan" }, { status: 409 }) : NextResponse.json({ ok: true });
  }
  const stockId = input?.id;
  if (input?.action === "edit" && typeof stockId === "string" && id.test(stockId) && credentials(input)) {
    const { data, error } = await stock.update({ username: input.username, password: input.password })
      .eq("id", stockId).eq("is_used", false).is("assigned_order_item_id", null).select("id").maybeSingle();
    return error || !data ? NextResponse.json({ error: "Stok tidak tersedia untuk diubah" }, { status: 409 }) : NextResponse.json(data);
  }
  if (input?.action === "delete" && Array.isArray(input.ids) && input.ids.length > 0 && input.ids.every((value: unknown) => typeof value === "string" && id.test(value))) {
    const { data, error } = await stock.delete().in("id", input.ids).eq("is_used", false)
      .is("assigned_order_item_id", null).select("id");
    return error ? NextResponse.json({ error: "Stok gagal dihapus" }, { status: 409 }) : NextResponse.json(data);
  }
  return invalid();
}
