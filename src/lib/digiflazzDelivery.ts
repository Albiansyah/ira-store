import { digiflazzMode, matchDigiflazzResult, topup, type ProviderResult, type Submission } from "./digiflazz";
import { getSupabaseAdmin } from "./supabaseServerClient";

type ProviderItem = {
  id: string;
  order_id: string;
  provider_sku_snapshot: string | null;
  provider_target: string | null;
  provider_order_id: string | null;
  provider_max_cost: number | null;
  provider_testing: boolean | null;
  provider_first_attempt_at: string | null;
  provider_status: string | null;
  provider_policy_snapshot: { kind?: string } | null;
};

function submission(item: ProviderItem): Submission | null {
  const { provider_sku_snapshot: sku, provider_target: customerNo, provider_order_id: refId,
    provider_max_cost: maxCost, provider_testing: testing } = item;
  return sku && customerNo && refId && maxCost && typeof testing === "boolean" && item.provider_first_attempt_at
    ? { sku, customerNo, refId, maxCost, testing } : null;
}

export function providerDeliveryMessage(result: ProviderResult) {
  if (result.status === "Sukses") return result.sn ? `Transaksi berhasil. SN atau kode: ${result.sn}` : "Transaksi berhasil dikirim.";
  if (result.status === "Gagal") return "Pengiriman gagal di penyedia. Hubungi bantuan dengan kode pesanan.";
  return "Pesanan sedang diproses oleh penyedia.";
}

async function saveResult(item: ProviderItem, result: ProviderResult) {
  const kind = item.provider_policy_snapshot?.kind;
  if (result.status === "Sukses" && (kind === "pln" || kind === "voucher") && !result.sn) {
    console.warn("Digiflazz success did not include the required code", item.id);
    return;
  }
  const db = getSupabaseAdmin();
  const { error } = await db.from("order_items").update({
    provider_status: result.status,
    provider_message: providerDeliveryMessage(result),
    provider_sn: result.status === "Sukses" ? result.sn ?? null : null,
    provider_review: result.status === "Gagal" ? "provider_failed" : null,
    ...(result.status === "Pending" ? {} : { provider_next_check_at: new Date().toISOString() }),
  }).eq("id", item.id).eq("provider_order_id", result.ref_id).eq("provider_target", result.customer_no)
    .eq("provider_sku_snapshot", result.buyer_sku_code)
    .or("provider_status.is.null,provider_status.eq.Pending");
  if (error) throw error;
}

export async function receiveProviderResult(ref: string, raw: unknown) {
  const db = getSupabaseAdmin();
  const { data: item, error } = await db.from("order_items")
    .select("id, order_id, provider_sku_snapshot, provider_target, provider_order_id, provider_max_cost, provider_testing, provider_first_attempt_at, provider_status, provider_policy_snapshot, orders!inner(status)")
    .eq("provider_order_id", ref).in("orders.status", ["paid", "completed"]).maybeSingle();
  if (error) throw error;
  if (!item) return null;
  const expected = submission(item);
  const result = expected && matchDigiflazzResult(raw, expected);
  if (!result) {
    // Unknown SKU/target pairs can never complete a delivery via webhook.
    console.warn("Digiflazz callback does not match the transaction snapshot", item.id);
    return null;
  }
  if (item.provider_status === "Sukses" || item.provider_status === "Gagal") {
    if (result.status !== "Pending" && result.status !== item.provider_status) {
      const { error: reviewError } = await db.from("order_items").update({ provider_review: "conflicting_status" })
        .eq("id", item.id).eq("provider_status", item.provider_status);
      if (reviewError) throw reviewError;
    }
  } else {
    await saveResult(item, result);
  }
  return { orderId: item.order_id, terminal: result.status !== "Pending" };
}

export async function submitOrCheckDigiflazz(itemId: string, testing: boolean) {
  if (digiflazzMode() !== (testing ? "test" : "live")) return;
  const db = getSupabaseAdmin();
  const { data, error } = await db.rpc("claim_digiflazz_item", { item_ref: itemId }).maybeSingle();
  if (error) throw error;
  if (!data) return;
  const item = data as ProviderItem;
  const expected = submission(item);
  if (!expected) return;
  try {
    const result = matchDigiflazzResult(await topup(expected), expected);
    if (!result) throw new Error("Provider reply does not match");
    await saveResult(item, result);
  } catch {
    // The same reference and next-check time were saved before the network call.
    console.warn("Digiflazz result pending verification", itemId);
  }
}
