import { mode, verifyPayment } from "./borderpay";
import { getSupabaseAdmin } from "./supabaseServerClient";
import { submitOrCheckDigiflazz } from "./digiflazzDelivery";
import { runSmmJobs } from "./smmDelivery";
import { canBuyOffer } from "./digiflazzCatalog";

export async function reconcilePayment(orderId: string) {
  const amount = await verifyPayment(orderId);
  if (amount === null) return false;
  if (!await fulfillVerifiedPayment(orderId, amount, `borderpay:${mode()}`)) {
    throw new Error("Verified BorderPay payment does not match the order");
  }
  return true;
}

export async function fulfillVerifiedPayment(orderId: string, amount: number, marker: string | null) {
  const db = getSupabaseAdmin();
  const { data: preparation, error } = await db.rpc("prepare_paid_order", {
    order_ref: orderId, verified_amount: amount, provider_marker: marker,
  });
  
  if (error) throw error;
  if (preparation === "complete" || preparation === "stock_pending") return true;
  if (preparation !== "ready") return false;

  const now = new Date().toISOString();
  const stale = new Date(Date.now() - 5 * 60_000).toISOString();
  
  const { data: order, error: claimError } = await db.from("orders")
    .update({ delivery_claimed_at: now }).eq("id", orderId).eq("status", "paid")
    .or(`delivery_claimed_at.is.null,delivery_claimed_at.lt.${stale}`)
    .select("id, created_at").maybeSingle();
    
  if (claimError) throw claimError;
  if (!order) {
    const { data: current } = await db.from("orders").select("status").eq("id", orderId).single();
    if (current?.status === "completed") return true;
    throw new Error("Delivery in progress");
  }

  async function completeDelivery() {
    const { error: completionError } = await db.from("orders")
      .update({ status: "completed", delivery_claimed_at: null })
      .eq("id", orderId).eq("delivery_claimed_at", now);
    if (completionError) throw completionError;
    return true;
  }

  try {
    const { data: items, error: itemError } = await db.from("order_items")
      .select(`
        id, quantity, effective_unit_count, target_data, unit_price,
        provider_order_id, provider_status, provider_review, provider_sku_snapshot,
        provider_testing, provider_policy_snapshot,
        products!inner(name, product_type, file_url, username, password, api_key, provider_sku, provider_catalog, provider_checked_at)
      `)
      .eq("order_id", orderId);
      
    if (itemError || !items?.length) throw new Error("Order items unavailable");

    const itemIds = items.map(i => i.id);
    const { data: priorDeliveries, error: deliveryError } = await db.from("order_deliveries")
      .select("id").in("order_item_id", itemIds).limit(1);
      
    if (deliveryError) throw deliveryError;
    
    const hasDeliveries = Boolean(priorDeliveries?.length);

    const smmItems = items.filter(item => {
      const product = Array.isArray(item.products) ? item.products[0] : item.products;
      return product.product_type === "smm";
    });
    const smmJobs = smmItems.length ? await runSmmJobs(orderId) : [];

    const deliveriesToInsert: any[] = [];

    for (const item of items) {
      const product = Array.isArray(item.products) ? item.products[0] : item.products;

      // ─── A. PRODUK PPOB (DIGIFLAZZ) ───
      if (product.product_type === "smm") {
        const job = smmJobs.find(row => row.order_item_id === item.id);
        deliveriesToInsert.push({
          order_item_id: item.id, delivery_type: "text",
          text_content: job?.message ?? "Pesanan SMM sedang menunggu pengiriman.",
        });
      } else if (item.provider_sku_snapshot || item.provider_order_id || product.product_type === "ppob") {
        if (!item.provider_sku_snapshot) {
          const { error } = await db.from("order_items").update({
            provider_review: "legacy_destination",
            provider_message: "Tujuan pesanan lama perlu diperiksa tim bantuan.",
          }).eq("id", item.id).is("provider_review", null);
          if (error) throw error;
        } else if (!item.provider_order_id && Date.parse(order.created_at) < Date.now() - 24 * 60 * 60_000) {
          const { error } = await db.from("order_items").update({
            provider_review: "unsent_order_expired",
            provider_message: "Pesanan memerlukan pemeriksaan tim bantuan sebelum dikirim.",
          }).eq("id", item.id).is("provider_order_id", null).is("provider_review", null);
          if (error) throw error;
        } else if (item.provider_order_id ||
            (item.provider_sku_snapshot === product.provider_sku &&
             canBuyOffer({ ...product, digiflazz_policy: item.provider_policy_snapshot }, Number(item.unit_price)))) {
          await submitOrCheckDigiflazz(item.id, item.provider_testing === true);
        } else {
          // No provider request was made. Wait for the SKU to become available.
          const { error } = await db.from("order_items").update({
            provider_next_check_at: new Date(Date.now() + 5 * 60_000).toISOString(),
            provider_message: "Pembayaran diterima. Produk sedang tidak tersedia di penyedia.",
          }).eq("id", item.id).is("provider_order_id", null);
          if (error) throw error;
        }
        deliveriesToInsert.push({
          order_item_id: item.id,
          delivery_type: "text",
          text_content: "Pesanan sedang diproses oleh penyedia.",
        });
      }
      // ─── B. PRODUK GMAIL / AI STOK AKUN ───
      else if (product.product_type === "gmail" || (product.product_type === "ai" && !product.file_url && !product.api_key && !product.username)) {
        const { data: stock, error: stockError } = await db.from("accounts_stock")
          .select("username, password").eq("assigned_order_item_id", item.id);
          
        if (stockError || stock?.length !== item.effective_unit_count) {
          throw new Error("Assigned stock unavailable");
        }
        
        deliveriesToInsert.push(...stock.map(account => ({
          order_item_id: item.id,
          delivery_type: 'account',
          username: account.username,
          password: account.password
        })));
      } 
      // ─── C. LANGGANAN AI / API KEY ───
      else if (product.product_type === "ai_subscription" && product.api_key) {
        for (let i = 0; i < item.quantity; i++) {
          deliveriesToInsert.push({
            order_item_id: item.id,
            delivery_type: 'api_key',
            api_key: product.api_key
          });
        }
      } 
      // ─── D. PRODUK AI AKUN STATIS ───
      else if (product.product_type === "ai" && product.username && product.password) {
        for (let i = 0; i < item.quantity; i++) {
          deliveriesToInsert.push({
            order_item_id: item.id,
            delivery_type: 'account',
            username: product.username,
            password: product.password
          });
        }
      }
      
      // ─── E. PRODUK FILE (EBOOK/TEMPLATE) ───
      if (product.file_url && !["ppob", "smm"].includes(product.product_type) && !item.provider_sku_snapshot) {
        deliveriesToInsert.push({
          order_item_id: item.id,
          delivery_type: 'file',
          file_url: product.file_url
        });
      }

      if (!deliveriesToInsert.some(d => d.order_item_id === item.id)) {
        deliveriesToInsert.push({
          order_item_id: item.id,
          delivery_type: 'text',
          text_content: "Produk ini tidak memerlukan data akses khusus."
        });
      }
    }

    if (!hasDeliveries) {
      const { error: insertError } = await db.from("order_deliveries").insert(deliveriesToInsert);
      if (insertError) throw insertError;
    }

    const { data: providers, error: providerError } = await db.from("order_items")
      .select("id, provider_status, provider_message, provider_review").in("id", itemIds)
      .or("provider_order_id.not.is.null,provider_sku_snapshot.not.is.null,provider_review.not.is.null");
    if (providerError) throw providerError;
    for (const provider of providers) {
      if (!provider.provider_message) continue;
      const { error } = await db.from("order_deliveries").update({ text_content: provider.provider_message })
        .eq("order_item_id", provider.id).eq("delivery_type", "text");
      if (error) throw error;
    }
    for (const job of smmJobs) {
      if (!job.message) continue;
      const { error } = await db.from("order_deliveries").update({ text_content: job.message })
        .eq("order_item_id", job.order_item_id).eq("delivery_type", "text");
      if (error) throw error;
    }

    if (providers.every(provider => !provider.provider_review && provider.provider_status === "Sukses") &&
        smmJobs.length === smmItems.length && smmJobs.every(job => job.status === "completed")) {
      return await completeDelivery();
    }
    const terminalSmm = smmJobs.filter(job => ["completed", "partial", "failed", "review"].includes(job.status));
    if (terminalSmm.length) {
      const { error } = await db.from("smm_order_jobs").update({ next_check_at: null })
        .in("order_item_id", terminalSmm.map(job => job.order_item_id)).in("status", ["completed", "partial", "failed", "review"]);
      if (error) throw error;
    }
    const terminal = providers.filter(provider => ["Sukses", "Gagal"].includes(provider.provider_status ?? ""));
    if (terminal.length) {
      const { error } = await db.from("order_items").update({ provider_next_check_at: null }).in("id", terminal.map(provider => provider.id));
      if (error) throw error;
    }
    const { error: releaseError } = await db.from("orders").update({ delivery_claimed_at: null })
      .eq("id", orderId).eq("delivery_claimed_at", now);
    if (releaseError) throw releaseError;
    return true;
  } catch (error) {
    await db.from("orders").update({ delivery_claimed_at: null })
      .eq("id", orderId).eq("delivery_claimed_at", now);
    throw error;
  }
}
