// src/app/api/orders/create/route.ts
import { createHash, randomUUID } from "node:crypto";
import { canBuyOffer } from "@/lib/digiflazzCatalog";
import { digiflazzBalance, digiflazzConfigured, digiflazzMode } from "@/lib/digiflazz";
import { TargetError, verifyTarget } from "@/lib/digiflazzTargets";
import { currentSmmPrice, getSmmSettings } from "@/lib/smmCatalog";
import { smmLineTotal, smmTarget } from "@/lib/smmPricing";
import { getSmmBalance } from "@/lib/indosmm";
import { checkoutPrice } from "@/lib/price";
import { NextResponse } from "next/server";
import { signedInAccount } from "@/lib/accountIdentity";
import { createPayment, mode, readPayment, reference } from "@/lib/borderpay";

// Opsional: Naikkan batas waktu serverless function Vercel (khusus Vercel Pro)
export const maxDuration = 60; 

interface CreateOrderItemInput {
  productId: string;
  quantity: number;
  target_data?: string | null;
  target_check?: string | null;
}

interface CreateOrderBody {
  buyerPhone: string;
  items: CreateOrderItemInput[];
  referralCode?: string;
  attempt?: string;
  expectedTotal?: number;
}

export async function POST(req: Request) {
  try {
    const account = await signedInAccount(req);
    if (!account) {
      return NextResponse.json(
        { success: false, error: "Masuk dengan akun kamu untuk melanjutkan checkout." },
        { status: 401 }
      );
    }
    const { db: supabase, email: buyerEmail, userId } = account;
    const body = (await req.json().catch(() => null)) as CreateOrderBody | null;
    if (!body || typeof body !== "object") return NextResponse.json({ error: "Data checkout tidak valid" }, { status: 400 });

    const buyerPhone = typeof body.buyerPhone === "string" ? body.buyerPhone.trim().replace(/[+\s-]/g, "") : "";
    const items = Array.isArray(body.items) ? body.items : [];
    const referralCode = body.referralCode ? String(body.referralCode).trim() : undefined;

    // Validasi input
    if (!/^(?:0|62)8[0-9]{8,12}$/.test(buyerPhone)) {
      return NextResponse.json(
        { success: false, error: "Nomor WhatsApp tidak valid" },
        { status: 400 }
      );
    }

    if (!items.length) {
      return NextResponse.json(
        { success: false, error: "Keranjang kosong" },
        { status: 400 }
      );
    }

    if (items.length > 100 || items.some(item => !item || typeof item.productId !== "string" || !reference.test(item.productId))) {
      return NextResponse.json({ error: "Keranjang tidak valid" }, { status: 400 });
    }
    const attempt = typeof body.attempt === "string" && /^[a-f0-9-]{36}$/i.test(body.attempt) ? body.attempt : randomUUID();
    const fingerprint = createHash("sha256").update(JSON.stringify({ buyerPhone, items: items.map(({ productId, quantity, target_data }) => ({ productId, quantity, target_data })), referralCode })).digest("hex");
    const paymentMode = mode();
    const { data: previous, error: attemptError } = await supabase.from("orders")
      .select("*").eq("user_id", userId).eq("checkout_attempt", attempt).maybeSingle();
    if (attemptError) throw attemptError;

    async function resume(order: { id: string; checkout_fingerprint: string; payment_url: string | null; payment_reference: string; status: string; payment_state?: string | null }) {
      if (order.checkout_fingerprint !== fingerprint || order.payment_reference !== `borderpay:${paymentMode}`) {
        return NextResponse.json({ error: "Data percobaan checkout berubah" }, { status: 409 });
      }
      if (order.status !== "pending") return NextResponse.json({ statusUrl: `/status?order=${order.id}` });
      if (order.payment_url) {
        const session = await readPayment(order.id);
        if (session?.status !== "pending") return NextResponse.json({ statusUrl: `/status?order=${order.id}` });
        return NextResponse.json({ success: true, orderId: order.id, paymentUrl: order.payment_url, grandTotal: grandTotalForPayment });
      }
      try {
        const session = await createPayment(order.id, grandTotalForPayment);
        const expiresAt = session.expiresAt && Number.isFinite(Date.parse(session.expiresAt)) ? session.expiresAt : null;
        const { error } = await supabase.from("orders").update({
          payment_url: session.url,
          payment_expires_at: expiresAt,
          ...(expiresAt ? { reservation_expires_at: expiresAt } : {}),
        }).eq("id", order.id).eq("status", "pending");
        if (error) throw error;
        return NextResponse.json({ success: true, orderId: order.id, paymentUrl: session.url, grandTotal: grandTotalForPayment });
      } catch {
        return NextResponse.json({ error: "Tagihan belum bisa dimuat. Coba lagi untuk melanjutkan pesanan yang sama." }, { status: 502 });
      }
    }

    let grandTotalForPayment: number;
    if (previous) {
      const { data: previousItems, error } = await supabase.from("order_items")
        .select("total_price, provider_sku_snapshot, products(product_type)").eq("order_id", previous.id);
      if (error) throw error;
      if (previous.status === "pending" && previousItems.some(item => {
        const product = Array.isArray(item.products) ? item.products[0] : item.products;
        return product?.product_type === "ppob" && !item.provider_sku_snapshot;
      })) {
        return NextResponse.json({ error: "Tagihan PPOB lama perlu diperiksa. Hubungi bantuan dengan kode pesanan, atau buat pesanan baru jika tagihan belum dibayar dan sudah kedaluwarsa." }, { status: 409 });
      }
      grandTotalForPayment = previousItems.reduce((sum, item) => sum + Number(item.total_price), 0);
      return await resume(previous);
    }

    // Get unique product IDs
    const productIds = [...new Set(items.map((it) => it.productId))];

    // Fetch products from database
    const { data: productsData, error: productsError } = await supabase
      .from("products")
      .select("id, name, price, discount_price, unit_count, is_active, product_type, file_url, provider_sku, digiflazz_policy, provider_catalog, provider_checked_at, smm_service_id, smm_offer, smm_pricing")
      .in("id", productIds);

    if (productsError || !productsData) {
      console.error("Load products in order error:", productsError);
      return NextResponse.json(
        { success: false, error: "Gagal mengambil data produk: " + (productsError?.message || "unknown error") },
        { status: 500 }
      );
    }

    // Create products map for quick lookup
    const productsMap = new Map(
      productsData.map((p: any) => [p.id as string, { ...p, price: checkoutPrice(p.price, p.discount_price) }])
    );

    if (items.filter(item => productsMap.get(item.productId)?.product_type === "ppob").length > 5) {
      return NextResponse.json({ error: "Maksimal lima transaksi PPOB atau game dalam satu pesanan." }, { status: 400 });
    }

    const smmCount = items.filter(item => productsMap.get(item.productId)?.product_type === "smm").length;
    if (smmCount > 5) return NextResponse.json({ error: "Maksimal lima layanan SMM per pesanan." }, { status: 400 });
    const smmMarket = smmCount && paymentMode === "live" ? await getSmmSettings() : null;

    // Normalize and validate items
    let normalized: {
      product: any;
      quantity: number;
      unitCount: number;
      totalPrice: number;
      targetData: string | null;
      proof: ReturnType<typeof verifyTarget>;
      smmQuote?: { service_id: string; provider_rate: string; currency: string };
    }[] = [];

    try {
      normalized = items.map((item) => {
        const product = productsMap.get(item.productId);
        if (!product) throw new Error(`Produk dengan id ${item.productId} tidak ditemukan`);
        if (product.is_active === false) throw new Error(`Produk ${product.name} tidak aktif`);

        const targetData = item.target_data ? String(item.target_data).trim() : null;
        let proof: ReturnType<typeof verifyTarget> = null;
        if (product.product_type === "ppob") {
          if (!digiflazzConfigured() || digiflazzMode() !== paymentMode ||
              !canBuyOffer(product, product.price)) throw new TargetError(`${product.name} sedang tidak tersedia.`, 409);
          proof = verifyTarget(product, targetData, item.target_check);
          if (!proof) throw new TargetError(`Cek ulang tujuan untuk ${product.name} sebelum melanjutkan.`, 409);
        }

        const qty = Number(item.quantity);
        if (product.product_type === "smm") {
          const price = currentSmmPrice(product, smmMarket);
          const link = smmTarget(item.target_data, product.smm_pricing?.domain);
          if (!price || !smmMarket) throw new TargetError(`${product.name} sedang tidak tersedia.`, 409);
          if (!link || !Number.isSafeInteger(qty) || qty < product.smm_offer.min || qty > product.smm_offer.max) {
            throw new TargetError(`Periksa tautan dan jumlah layanan ${product.name}.`, 422);
          }
          return { product: { ...product, price }, quantity: qty, unitCount: qty, totalPrice: smmLineTotal(price, qty),
            targetData: link, proof: null,
            smmQuote: { service_id: product.smm_service_id, provider_rate: product.smm_offer.rate, currency: smmMarket.currency } };
        }
        if (!Number.isSafeInteger(qty) || qty < 1 || qty > 100 || (product.product_type === "ppob" && qty > 1)) throw new Error("Jumlah produk tidak valid");
        const unitCount = (product.unit_count as number) * qty;
        const totalPrice = (product.price as number) * qty;

        return { product, quantity: qty, unitCount, totalPrice, targetData, proof };
      });
    } catch (e: any) {
      if (e instanceof TargetError) return NextResponse.json({ error: e.message }, { status: e.status });
      return NextResponse.json({ success: false, error: e?.message || "Keranjang mengandung produk tidak valid" }, { status: 400 });
    }

    // Calculate totals
    const grandTotal = normalized.reduce((sum, it) => sum + it.totalPrice, 0);

    if (!Number.isSafeInteger(grandTotal) || grandTotal < 1000) {
      return NextResponse.json({ success: false, error: "Minimum pembayaran Rp1.000" }, { status: 400 });
    }
    if (typeof body.expectedTotal === "number" && body.expectedTotal !== grandTotal) {
      return NextResponse.json({ error: "Harga produk berubah. Periksa total terbaru lalu lanjutkan kembali.", priceChanged: true }, { status: 409 });
    }
    const ebookProducts = normalized.filter((it) => ["ebook", "template"].includes(it.product.product_type));

    // Validate ebook products have file_url
    for (const item of ebookProducts) {
      if (!item.product.file_url) {
        return NextResponse.json({ success: false, error: `Produk "${item.product.name}" belum memiliki file download.` }, { status: 400 });
      }
    }

    // Logic Cari Affiliate ID berdasarkan referral code
    let affiliateId = null;
    if (referralCode) {
      const { data: affData } = await supabase.from("affiliates").select("id, status").eq("referral_code", referralCode).single();
      if (affData && affData.status === "active") affiliateId = affData.id;
    }

    let smmBalance: number | undefined;
    if (smmCount) {
      try {
        const account = await getSmmBalance();
        const estimatedCost = normalized.reduce((sum, item) =>
          sum + (item.smmQuote ? Number(item.smmQuote.provider_rate) * item.quantity / 1000 : 0), 0);
        if (account.currency !== smmMarket?.currency || account.balance < estimatedCost) {
          return NextResponse.json({ error: "Kapasitas layanan IndoSMM sedang terbatas." }, { status: 503 });
        }
        smmBalance = account.balance;
      } catch {
        return NextResponse.json({ error: "Ketersediaan IndoSMM belum bisa diperiksa." }, { status: 503 });
      }
    }

    let providerBalance: number | undefined;
    if (paymentMode === "live" && normalized.some(item => item.proof)) {
      try {
        providerBalance = await digiflazzBalance();
      } catch {
        return NextResponse.json({ error: "Ketersediaan layanan Digiflazz belum bisa dipastikan. Coba lagi." }, { status: 503 });
      }
    }

    const { data: order, error: orderError } = await supabase.rpc("create_store_order", {
      purchase: {
        user_id: userId,
        buyer_email: buyerEmail,
        buyer_phone: buyerPhone,
        payment_reference: `borderpay:${paymentMode}`,
        affiliate_id: affiliateId,
        checkout_attempt: attempt,
        checkout_fingerprint: fingerprint,
        provider_balance: providerBalance,
        smm_balance: smmBalance,
      },
      lines: normalized.map(item => ({
        product_id: item.product.id,
        quantity: item.quantity,
        effective_unit_count: item.unitCount,
        unit_price: item.product.price,
        total_price: item.totalPrice,
        target_data: item.targetData,
        provider_sku_snapshot: item.proof?.sku,
        provider_target: item.proof?.customer,
        provider_max_cost: item.proof?.policy.max_cost,
        provider_testing: item.proof ? paymentMode === "test" : undefined,
        provider_nickname: item.proof?.nickname,
        provider_policy_snapshot: item.proof?.policy,
        smm_quote: item.smmQuote,
      })),
    });
    if (orderError?.code === "P0002") {
      return NextResponse.json({ error: "Stok tidak cukup. Sesuaikan isi keranjang dan coba lagi." }, { status: 409 });
    }
    if (orderError?.code === "P0003") return NextResponse.json({ error: "Produk atau ketersediaan penyedia berubah. Periksa kembali keranjang." }, { status: 409 });
    if (orderError?.code === "P0007") return NextResponse.json({ error: "Kapasitas layanan IndoSMM sedang terbatas." }, { status: 503 });
    if (orderError?.code === "P0006") return NextResponse.json({ error: "Harga atau layanan IndoSMM berubah. Cek keranjang lalu coba lagi.", priceChanged: true }, { status: 409 });
    if (orderError?.code === "P0005") return NextResponse.json({ error: "Kapasitas layanan penyedia sedang penuh. Coba lagi nanti." }, { status: 503 });
    if (orderError?.code === "P0004") return NextResponse.json({ error: "Produk ini hanya dapat dibeli satu kali per tujuan hari ini." }, { status: 409 });
    if (orderError || !order) throw orderError ?? new Error("Order unavailable");
    const { data: savedItems, error } = await supabase.from("order_items").select("total_price").eq("order_id", order.id);
    if (error) throw error;
    grandTotalForPayment = savedItems.reduce((sum, item) => sum + Number(item.total_price), 0);
    return await resume(order);

  } catch (err: any) {
    console.error("orders/create fatal error:", err);
    return NextResponse.json(
      { success: false, error: "Checkout belum bisa diproses. Coba lagi atau hubungi admin." },
      { status: 500 }
    );
  }
}
