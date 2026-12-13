// src/app/api/orders/create/route.ts
import { checkoutPrice } from "@/lib/price";
import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseServerClient";
import { createPayment, mode } from "@/lib/borderpay";

interface CreateOrderItemInput {
  productId: string;
  quantity: number;
  target_data?: string | null; // TAMBAHAN: Menerima data nomor HP/ID untuk PPOB
}

interface CreateOrderBody {
  buyerEmail: string;
  buyerPhone: string;
  items: CreateOrderItemInput[];
  referralCode?: string;
}

export async function POST(req: Request) {
  try {
    const supabase = getSupabaseAdmin();

    const body = (await req.json()) as CreateOrderBody;

    const buyerEmail = String(body.buyerEmail || "").trim();
    const buyerPhone = String(body.buyerPhone || "").trim();
    const items = Array.isArray(body.items) ? body.items : [];
    const referralCode = body.referralCode ? String(body.referralCode).trim() : undefined;

    // Validasi input
    if (!buyerEmail || !buyerPhone) {
      return NextResponse.json(
        { success: false, error: "Email dan nomor WhatsApp wajib diisi" },
        { status: 400 }
      );
    }

    if (!items.length) {
      return NextResponse.json(
        { success: false, error: "Keranjang kosong" },
        { status: 400 }
      );
    }

    // Get unique product IDs
    const productIds = [...new Set(items.map((it) => it.productId))];

    // Fetch products from database
    const { data: productsData, error: productsError } = await supabase
      .from("products")
      .select("id, name, price, discount_price, unit_count, is_active, product_type, file_url")
      .in("id", productIds);

    if (productsError || !productsData) {
      console.error("Load products in order error:", productsError);
      return NextResponse.json(
        {
          success: false,
          error: "Gagal mengambil data produk: " + (productsError?.message || "unknown error"),
        },
        { status: 500 }
      );
    }

    // Create products map for quick lookup
    const productsMap = new Map(
      productsData.map((p: any) => [p.id as string, { ...p, price: checkoutPrice(p.price, p.discount_price) }])
    );

    // Normalize and validate items
    let normalized: {
      product: any;
      quantity: number;
      unitCount: number;
      totalPrice: number;
      targetData: string | null; // TAMBAHAN
    }[] = [];

    try {
      normalized = items.map((item) => {
        const product = productsMap.get(item.productId);
        if (!product) {
          throw new Error(`Produk dengan id ${item.productId} tidak ditemukan`);
        }
        if (product.is_active === false) {
          throw new Error(`Produk ${product.name} tidak aktif`);
        }

        // TAMBAHAN: Validasi Target Data untuk PPOB
        const targetData = item.target_data ? String(item.target_data).trim() : null;
        if (product.product_type === 'ppob' && !targetData) {
          throw new Error(`Nomor tujuan/Target HP untuk ${product.name} wajib diisi.`);
        }

        const qty = Number(item.quantity);
        if (!Number.isSafeInteger(qty) || qty < 1) throw new Error("Jumlah produk tidak valid");
        const unitCount = (product.unit_count as number) * qty;
        const totalPrice = (product.price as number) * qty;

        return {
          product,
          quantity: qty,
          unitCount,
          totalPrice,
          targetData, // Simpan ke objek normalized
        };
      });
    } catch (e: any) {
      console.error("Normalize items error:", e);
      return NextResponse.json(
        {
          success: false,
          error: e?.message || "Keranjang mengandung produk tidak valid",
        },
        { status: 400 }
      );
    }

    // Calculate totals
    const totalUnits = normalized.reduce((sum, it) => sum + it.unitCount, 0);
    const grandTotal = normalized.reduce((sum, it) => sum + it.totalPrice, 0);

    if (!Number.isSafeInteger(grandTotal) || grandTotal < 1000) {
      return NextResponse.json({ success: false, error: "Minimum pembayaran Rp1.000" }, { status: 400 });
    }
    const paymentMode = mode();

    // Separate gmail and non-gmail products
    const gmailProducts = normalized.filter((it) => it.product.product_type === "gmail");
    const ebookProducts = normalized.filter((it) => it.product.product_type === "ebook");
    const otherProducts = normalized.filter(
      (it) => it.product.product_type !== "gmail" && it.product.product_type !== "ebook"
    );

    console.log(`[Order Create] Gmail: ${gmailProducts.length}, E-book: ${ebookProducts.length}, Other: ${otherProducts.length}`);

    // Check stock ONLY for gmail products
    if (gmailProducts.length > 0) {
      const totalGmailUnits = gmailProducts.reduce((sum, it) => sum + it.unitCount, 0);

      const { data: stockRows, error: stockErr } = await supabase
        .from("accounts_stock")
        .select("id, is_used");

      if (stockErr) {
        return NextResponse.json(
          {
            success: false,
            error: "Gagal mengecek stok akun: " + (stockErr?.message || "unknown error"),
          },
          { status: 500 }
        );
      }

      const availableStock = (stockRows ?? []).filter((row: any) => row.is_used !== true).length;

      if (availableStock < totalGmailUnits) {
        return NextResponse.json(
          {
            success: false,
            error: `Stok akun Gmail tidak cukup. Tersedia: ${availableStock}, dibutuhkan: ${totalGmailUnits}`,
          },
          { status: 400 }
        );
      }
    }

    // Validate ebook products have file_url
    for (const item of ebookProducts) {
      if (!item.product.file_url) {
        return NextResponse.json(
          {
            success: false,
            error: `E-book "${item.product.name}" belum memiliki file download. Hubungi admin.`,
          },
          { status: 400 }
        );
      }
    }

    // LOGIC CARI AFFILIATE ID BERDASARKAN REFERRAL CODE
    let affiliateId = null;
    if (referralCode) {
      try {
        const { data: affData, error: affError } = await supabase
          .from("affiliates")
          .select("id, status")
          .eq("referral_code", referralCode)
          .single();

        if (affData && affData.status === "active") {
          affiliateId = affData.id;
        }
      } catch (err) {
        console.log(`[Order Create] Error finding affiliate code: ${err}`);
      }
    }

    // Insert order to database
    const orderPayload: any = {
      buyer_email: buyerEmail,
      buyer_phone: buyerPhone,
      status: "pending",
      payment_reference: `borderpay:${paymentMode}`,
      affiliate_id: affiliateId,
    };

    const { data: orderInsert, error: orderErr } = await supabase
      .from("orders")
      .insert(orderPayload)
      .select("id")
      .single();

    if (orderErr || !orderInsert) {
      console.error("Create order error:", orderErr);
      return NextResponse.json(
        {
          success: false,
          error: "Gagal membuat order: " + (orderErr?.message || "unknown error"),
        },
        { status: 500 }
      );
    }

    const orderId: string = orderInsert.id;

    // Insert order items
    const orderItemsPayload = normalized.map((it) => ({
      order_id: orderId,
      product_id: it.product.id,
      quantity: it.quantity,
      effective_unit_count: it.unitCount,
      unit_price: it.product.price,
      total_price: it.totalPrice,
      target_data: it.targetData, // TAMBAHAN: Simpan Nomor HP ke Supabase!
    }));

    const { error: itemsErr } = await supabase
      .from("order_items")
      .insert(orderItemsPayload);

    if (itemsErr) {
      console.error("Insert order items error:", itemsErr);
      return NextResponse.json(
        {
          success: false,
          error: "Gagal menyimpan item order: " + (itemsErr?.message || "unknown error"),
        },
        { status: 500 }
      );
    }

    const paymentUrl = await createPayment(orderId, grandTotal);

    return NextResponse.json(
      {
        success: true,
        orderId,
        totalUnits,
        grandTotal,
        paymentUrl,
      },
      { status: 200 }
    );
  } catch (err: any) {
    console.error("orders/create fatal error:", err);
    return NextResponse.json(
      {
        success: false,
        error: "Checkout belum bisa diproses. Coba lagi atau hubungi admin.",
      },
      { status: 500 }
    );
  }
}
