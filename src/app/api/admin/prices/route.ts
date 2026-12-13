import { NextRequest, NextResponse } from "next/server";
import { adminCookie, hasAdminSession } from "@/lib/adminSession";
import { getSupabaseAdmin } from "@/lib/supabaseServerClient";

const fields = "id, name, price, product_type, is_active";

export async function GET(req: NextRequest) {
  if (!hasAdminSession(req.cookies.get(adminCookie)?.value)) return NextResponse.json({ error: "Masuk sebagai admin" }, { status: 401 });
  const db = getSupabaseAdmin();
  const products = [];
  const size = 500;
  for (let offset = 0; ; offset += size) {
    const { data, error } = await db.from("products").select(fields).order("name").order("id").range(offset, offset + size - 1);
    if (error) return NextResponse.json({ error: "Harga produk belum dapat dimuat" }, { status: 503 });
    products.push(...data);
    if (data.length < size) break;
  }
  return NextResponse.json(products);
}

export async function PATCH(req: NextRequest) {
  if (!hasAdminSession(req.cookies.get(adminCookie)?.value)) return NextResponse.json({ error: "Masuk sebagai admin" }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (typeof body?.id !== "string" || !Number.isSafeInteger(body.price) || body.price < 1000 || body.price > 100000000 ||
      typeof body.active !== "boolean") return NextResponse.json({ error: "Harga atau produk tidak valid" }, { status: 400 });
  const db = getSupabaseAdmin();
  const { data: product, error: readError } = await db.from("products").select("product_type").eq("id", body.id).maybeSingle();
  if (readError || !product) return NextResponse.json({ error: "Produk tidak ditemukan" }, { status: 404 });
  const price = { price: body.price, discount_price: null, discount_percentage: null };
  const changes = product.product_type === "ppob" ? price : { ...price, is_active: body.active };
  const { data, error } = await db.from("products").update(changes).eq("id", body.id)
    .eq("product_type", product.product_type).select(fields).maybeSingle();
  if (error || !data) return NextResponse.json({ error: "Perubahan harga belum tersimpan" }, { status: 409 });
  return NextResponse.json(data);
}
