import { mode, verifyPayment } from "./borderpay";
import { getSupabaseAdmin } from "./supabaseServerClient";
import { topup } from "./digiflazz"; // Import fungsi topup dari helper Digiflazz

export async function reconcilePayment(orderId: string) {
  const amount = await verifyPayment(orderId);
  return amount !== null && fulfillVerifiedPayment(orderId, amount, `borderpay:${mode()}`);
}

export async function fulfillVerifiedPayment(orderId: string, amount: number, marker: string | null) {
  const db = getSupabaseAdmin();
  const { data: preparation, error } = await db.rpc("prepare_paid_order", {
    order_ref: orderId, verified_amount: amount, provider_marker: marker,
  });
  
  if (error) throw error;
  if (preparation === "complete") return true;
  if (preparation !== "ready") return false;

  const now = new Date().toISOString();
  const stale = new Date(Date.now() - 5 * 60_000).toISOString();
  
  const { data: order, error: claimError } = await db.from("orders")
    .update({ delivery_claimed_at: now }).eq("id", orderId).eq("status", "paid")
    .or(`delivery_claimed_at.is.null,delivery_claimed_at.lt.${stale}`)
    .select("id").maybeSingle();
    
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

  let deliverySaved = false;
  try {
    const { data: items, error: itemError } = await db.from("order_items")
      .select(`
        id, quantity, effective_unit_count, target_data,
        products!inner(name, product_type, file_url, username, password, api_key, provider_sku)
      `)
      .eq("order_id", orderId);
      
    if (itemError || !items?.length) throw new Error("Order items unavailable");

    const itemIds = items.map(i => i.id);
    const { data: priorDeliveries, error: deliveryError } = await db.from("order_deliveries")
      .select("id").in("order_item_id", itemIds).limit(1);
      
    if (deliveryError) throw deliveryError;
    
    if (priorDeliveries && priorDeliveries.length > 0) {
      deliverySaved = true;
      return await completeDelivery();
    }

    const deliveriesToInsert: any[] = [];

    for (const item of items) {
      const product = Array.isArray(item.products) ? item.products[0] : item.products;

      // ─── A. PRODUK PPOB (DIGIFLAZZ) ───
      if (product.product_type === "ppob") {
        if (!product.provider_sku) throw new Error(`SKU Digiflazz untuk ${product.name} belum diatur.`);
        if (!item.target_data) throw new Error(`Nomor tujuan untuk ${product.name} kosong.`);

        const refId = `INV-${Date.now()}-${item.id.slice(0, 8)}`; // Ref ID Unik
        let textContent = "Sedang diproses oleh penyedia...";

        try {
          // Panggil Digiflazz
          const result = await topup({
            sku: product.provider_sku,
            customerNo: item.target_data,
            refId: refId,
          });

          // Simpan status ke order_items
          await db.from("order_items").update({
            provider_order_id: refId,
            provider_status: result.status,
          }).eq("id", item.id);

          if (result.status === "Sukses") {
            textContent = `Transaksi Sukses. SN: ${result.sn || "-"}\nPesan: ${result.message}`;
          } else if (result.status === "Gagal") {
            textContent = `Transaksi Gagal. Pesan: ${result.message}. Silakan hubungi admin.`;
          } else {
            textContent = `Transaksi Pending. Sedang menunggu respon penyedia.`;
          }
        } catch (err: any) {
          console.error("Digiflazz Error:", err.message);
          textContent = `Gagal terhubung ke penyedia: ${err.message}`;
          await db.from("order_items").update({ provider_status: "failed" }).eq("id", item.id);
        }

        deliveriesToInsert.push({
          order_item_id: item.id,
          delivery_type: 'text',
          text_content: textContent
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
      if (product.file_url) {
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

    const { error: insertError } = await db.from("order_deliveries").insert(deliveriesToInsert);
    if (insertError) throw insertError;

    deliverySaved = true;
    return await completeDelivery();

  } catch (error) {
    if (!deliverySaved) {
      await db.from("orders").update({ delivery_claimed_at: null })
        .eq("id", orderId).eq("delivery_claimed_at", now);
    }
    throw error;
  }
}