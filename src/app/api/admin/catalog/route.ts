import { NextRequest, NextResponse } from "next/server";
import { adminCookie, hasAdminSession } from "@/lib/adminSession";
import { parseTargetPolicy } from "@/lib/digitalTargets";
import { isManagedProductType } from "@/lib/productCategories";
import { getSupabaseAdmin } from "@/lib/supabaseServerClient";

const bucket = "product-logos";
const maxSize = 1024 * 1024;

function allowed(req: NextRequest) {
  return hasAdminSession(req.cookies.get(adminCookie)?.value);
}

function unauthorized() {
  return NextResponse.json({ error: "Masuk sebagai admin untuk melanjutkan" }, { status: 401 });
}

export async function GET(req: NextRequest) {
  if (!allowed(req)) return unauthorized();
  const db = getSupabaseAdmin();
  const products = [];
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const category = req.nextUrl.searchParams.get("category");
    let query = db.from("products").select("*").order("id");
    if (category === "ai") query = query.in("product_type", ["ai", "ai_subscription"]);
    else if (isManagedProductType(category)) query = query.eq("product_type", category);
    const { data, error } = await query.range(offset, offset + pageSize - 1);
    if (error) return NextResponse.json({ error: "Katalog belum dapat dimuat. Cek migrasi database." }, { status: 503 });
    products.push(...data);
    if (data.length < pageSize) break;
  }
  return NextResponse.json(products);
}

export async function POST(req: NextRequest) {
  if (!allowed(req)) return unauthorized();
  const input = await req.json().catch(() => null);
  const name = typeof input?.name === "string" ? input.name.trim() : "";
  const description = typeof input?.description === "string" ? input.description.trim() : "";
  const price = Number(input?.price);
  const units = Number(input?.units ?? 1);
  const discountPrice = input?.discountPrice ? Number(input.discountPrice) : null;
  
  // Validasi fileUrl dilonggarkan (bisa teks bebas)
  const fileUrl = typeof input?.fileUrl === "string" ? input.fileUrl.trim() : "";
  
  const sku = typeof input?.sku === "string" ? input.sku.trim() : "";
  if (input?.type === "smm") return NextResponse.json({ error: "Kelola layanan ini dari halaman IndoSMM" }, { status: 400 });
  const digital = input?.type === "ppob";
  const policy = digital && input.targetKind ? parseTargetPolicy({
    kind: input.targetKind,
    format: input.targetKind === "mlbb" ? input.targetFormat : "plain",
    prefixes: typeof input.targetPrefixes === "string" ? input.targetPrefixes.split(",").map((prefix: string) => prefix.trim()).filter(Boolean) : [],
    max_cost: Number(input.providerMaxCost),
  }) : null;

  const platform = typeof input?.platform === "string" ? input.platform.trim() : null;
  const duration = typeof input?.duration === "string" ? input.duration.trim() : null;
  const hasWarranty = input?.has_warranty === true;
  const warrantyDuration = typeof input?.warranty_duration === "string" ? input.warranty_duration.trim() : null;
  const aiUsername = typeof input?.username === "string" ? input.username.trim() : null;
  const aiPassword = typeof input?.password === "string" ? input.password.trim() : null;
  const apiKey = typeof input?.api_key === "string" ? input.api_key.trim() : null;
  const minMargin = input?.min_margin ? Number(input.min_margin) : null;

  // Cek panjang teks maksimal agar tidak error DB
  if (!name || name.length > 120 || description.length > 2000 || !Number.isSafeInteger(price) ||
      price < 1000 || price > 100000000 || !Number.isSafeInteger(units) || units < 1 || units > 10000 ||
      (discountPrice !== null && (!Number.isSafeInteger(discountPrice) || discountPrice < 1000 || discountPrice >= price)) ||
      !isManagedProductType(input?.type) || fileUrl.length > 2048 || sku.length > 100) {
    return NextResponse.json({ error: "Periksa nama, harga, jumlah unit, diskon, dan tautan produk" }, { status: 400 });
  }

  if (digital && ((input.targetKind && !policy) ||
      (input.active === true && (!policy || !sku || policy.max_cost > (discountPrice ?? price))))) {
    return NextResponse.json({ error: "Periksa aturan tujuan, SKU, dan batas biaya Digiflazz. Batas biaya tidak boleh melebihi harga jual." }, { status: 400 });
  }

  const payload = {
    name, description, price, product_type: input.type, unit_count: units, is_active: input.active === true,
    file_url: fileUrl || null, // Simpan teks bebas atau null
    discount_price: discountPrice,
    discount_percentage: discountPrice === null ? null : Math.round((1 - discountPrice / price) * 100),
    ...(digital ? { provider_sku: sku || null, digiflazz_policy: policy } : {}),
    ...(input.type === "ai" || input.type === "ai_subscription" ? {
      platform,
      duration: duration || null, // Boleh kosong
      has_warranty: hasWarranty,
      warranty_duration: hasWarranty ? warrantyDuration : null,
      username: aiUsername || null, // Boleh kosong
      password: aiPassword || null, // Boleh kosong
      api_key: apiKey || null,
      min_margin: minMargin
    } : {})
  };

  const db = getSupabaseAdmin();
  if (digital && input.id) {
    const { data: original, error } = await db.from("products").select("provider_sku")
      .eq("id", input.id).eq("product_type", "ppob").maybeSingle();
    if (error || !original) return NextResponse.json({ error: "SKU asal tidak ditemukan" }, { status: 404 });
    if (original.provider_sku && original.provider_sku !== sku) {
      return NextResponse.json({ error: "SKU Digiflazz yang sudah tersimpan tidak dapat diganti. Buat produk terpisah untuk SKU baru." }, { status: 409 });
    }
  }
  const product = db.from("products");
  let query = input.id ? product.update(payload).eq("id", input.id) : product.insert(payload);
  if (input.id) query = input.type === "ai" || input.type === "ai_subscription"
    ? query.in("product_type", ["ai", "ai_subscription"])
    : query.eq("product_type", input.type);
  const { data, error } = await query.select("*").single();
  if (error) {
    console.error("Catalog save failed", error.code);
    return NextResponse.json({ error: "Produk gagal disimpan. Periksa data atau SKU yang sudah digunakan." }, { status: 409 });
  }
  return NextResponse.json(data);
}

export async function PATCH(req: NextRequest) {
  if (!allowed(req)) return unauthorized();
  const body = await req.json().catch(() => null);
  if (typeof body?.id !== "string" || typeof body.active !== "boolean") {
    return NextResponse.json({ error: "Produk atau status tidak valid" }, { status: 400 });
  }
  const { data, error } = await getSupabaseAdmin().from("products").update({ is_active: body.active })
    .eq("id", body.id).neq("product_type", "ppob").select("*").maybeSingle();
  if (error || !data) return NextResponse.json({ error: "Status produk gagal diperbarui" }, { status: 409 });
  return NextResponse.json(data);
}

export async function DELETE(req: NextRequest) {
  if (!allowed(req)) return unauthorized();
  const body = await req.json().catch(() => null);
  if (typeof body?.id !== "string" || !body.id || body.id.length > 64) {
    return NextResponse.json({ error: "Produk tidak valid" }, { status: 400 });
  }
  const db = getSupabaseAdmin();
  const { data: references, error: orderError } = await db.from("order_items")
    .select("id").eq("product_id", body.id).limit(1);
  if (orderError) return NextResponse.json({ error: "Riwayat produk belum dapat diperiksa" }, { status: 503 });
  if (references.length) return NextResponse.json({ error: "Produk memiliki riwayat pesanan. Nonaktifkan produk untuk menyembunyikannya." }, { status: 409 });
  const { data, error } = await db.from("products").delete().eq("id", body.id).select("*").maybeSingle();
  if (error || !data) return NextResponse.json({ error: "Produk belum dapat dihapus" }, { status: 409 });
  const storage = db.storage.from(bucket);
  const previous = data.image_url;
  const previousPath = previous?.slice(storage.getPublicUrl("").data.publicUrl.length);
  if (previousPath && /^[a-f0-9-]+\.(png|jpg|webp)$/.test(previousPath) &&
      previous === storage.getPublicUrl(previousPath).data.publicUrl) await storage.remove([previousPath]);
  return NextResponse.json({ ok: true, id: data.id });
}

function imageFormat(bytes: Buffer) {
  if (bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return ["png", "image/png"];
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return ["jpg", "image/jpeg"];
  if (bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") return ["webp", "image/webp"];
  return null;
}

export async function PUT(req: NextRequest) {
  if (!allowed(req)) return unauthorized();
  if (Number(req.headers.get("content-length")) > maxSize + 16384) {
    return NextResponse.json({ error: "Ukuran logo maksimal 1 MB" }, { status: 413 });
  }
  const form = await req.formData().catch(() => null);
  const id = form?.get("productId");
  const file = form?.get("logo");
  if (typeof id !== "string" || !(file instanceof File) || !file.size || file.size > maxSize) {
    return NextResponse.json({ error: "Pilih produk dan gambar maksimal 1 MB" }, { status: 400 });
  }
  const bytes = Buffer.from(await file.arrayBuffer());
  const format = imageFormat(bytes);
  if (!format) return NextResponse.json({ error: "Gunakan PNG, JPG, atau WebP" }, { status: 400 });

  const db = getSupabaseAdmin();
  const { data: product, error: findError } = await db.from("products").select("id, image_url").eq("id", id).maybeSingle();
  if (findError) return NextResponse.json({ error: "Penyimpanan logo belum tersedia. Periksa migrasi katalog." }, { status: 503 });
  if (!product) return NextResponse.json({ error: "Produk tidak ditemukan" }, { status: 404 });
  const storage = db.storage.from(bucket);
  const path = crypto.randomUUID() + "." + format[0];
  const { error: uploadError } = await storage.upload(path, bytes, { contentType: format[1], cacheControl: "31536000" });
  if (uploadError) return NextResponse.json({ error: "Gagal menyimpan file logo. Cek konfigurasi penyimpanan." }, { status: 503 });
  const { data: { publicUrl } } = storage.getPublicUrl(path);
  const update = db.from("products").update({ image_url: publicUrl }).eq("id", id);
  const { data, error } = await (product.image_url === null
    ? update.is("image_url", null)
    : update.eq("image_url", product.image_url)).select("*").maybeSingle();
  if (error || !data) {
    await storage.remove([path]);
    return NextResponse.json({ error: "Logo gagal disimpan atau produk baru saja diubah. Coba ulang." }, { status: 409 });
  }
  const oldPath = product.image_url?.slice(storage.getPublicUrl("").data.publicUrl.length);
  if (oldPath && /^[a-f0-9-]+\.(png|jpg|webp)$/.test(oldPath) &&
      product.image_url === storage.getPublicUrl(oldPath).data.publicUrl) await storage.remove([oldPath]);

  return NextResponse.json(data);
}