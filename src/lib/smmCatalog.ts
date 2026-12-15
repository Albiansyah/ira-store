import { getSmmBalance, getSmmServices, indoSmmEnabled } from "./indosmm";
import { smmPricePerThousand, type SmmPricing, type SmmSettings } from "./smmPricing";
import { getSupabaseAdmin } from "./supabaseServerClient";

export type SmmOffer = { smm_service_id: string | null; smm_offer: {
  rate: string; min: number; max: number; currency: string;
} | null; smm_pricing: SmmPricing | null; provider_checked_at: string | null };

export function currentSmmPrice(offer: SmmOffer, market: SmmSettings | null) {
  if (!market || !offer.smm_service_id || !offer.smm_offer || !offer.smm_pricing || !offer.provider_checked_at ||
      offer.smm_offer.currency !== market.currency || !Number.isFinite(Date.parse(offer.provider_checked_at)) ||
      Date.now() - Date.parse(offer.provider_checked_at) > 26 * 60 * 60_000) return null;
  return smmPricePerThousand(offer.smm_offer.rate, market, offer.smm_pricing);
}

export async function getSmmSettings() {
  if (!indoSmmEnabled()) return null;
  const { data, error } = await getSupabaseAdmin().from("smm_settings").select("currency,rupiah_rate").eq("id", 1).maybeSingle();
  if (error) throw error;
  return data as SmmSettings | null;
}

export async function syncSmmCatalog() {
  const [offers, balance] = await Promise.all([getSmmServices(), getSmmBalance()]);
  const { data, error } = await getSupabaseAdmin().rpc("sync_smm_catalog", { offers, account_currency: balance.currency });
  if (error) throw error;
  return { count: data as number, currency: balance.currency };
}
