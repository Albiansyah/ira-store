import { getPriceList } from "./digiflazz";
import { getSupabaseAdmin } from "./supabaseServerClient";
import { parseTargetPolicy } from "./digitalTargets";

export type ProviderCatalog = { cost: number; available: boolean; multi?: boolean; cutoffFrom?: string; cutoffTo?: string };
export type DigitalOffer = {
  provider_catalog: ProviderCatalog | null;
  provider_checked_at: string | null;
  digiflazz_policy: unknown;
};

const clock = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

export function canBuyOffer(offer: DigitalOffer, price: number, now = new Date()) {
  const { provider_catalog: data, provider_checked_at: checked } = offer;
  const policy = parseTargetPolicy(offer.digiflazz_policy);
  if (!policy || !data?.available || !checked || !Number.isFinite(Date.parse(checked)) ||
      now.getTime() - Date.parse(checked) > 26 * 60 * 60_000 ||
      !Number.isSafeInteger(data.cost) || data.cost < 1 || data.cost > policy.max_cost || policy.max_cost > price) return false;
  const { cutoffFrom: start, cutoffTo: end } = data;
  if (!start || !end || start === end) return true;
  const time = clock.format(now);
  return start < end ? time < start || time >= end : time < start && time >= end;
}

function text(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export function normalizeProviderCatalog(feed: unknown[]) {
  const offers = new Map();
  for (const value of feed) {
    if (!value || typeof value !== "object") continue;
    const row = value as Record<string, unknown>;
    const sku = text(row.buyer_sku_code, 100);
    const name = text(row.product_name, 120);
    const category = text(row.category, 50);
    const brand = text(row.brand, 80).toUpperCase();
    const cost = Number(row.price);
    if (!sku || !name || !Number.isSafeInteger(cost) || cost < 1 || cost > 100_000_000) continue;
    const cutoffFrom = text(row.start_cut_off, 5);
    const cutoffTo = text(row.end_cut_off, 5);
    offers.set(sku, {
      sku, name, category, cost, description: text(row.desc, 2000),
      importable: ["TELKOMSEL", "INDOSAT", "DANA", "GOPAY", "OVO", "PLN"].includes(brand) ||
        ["games", "game", "voucher", "pln"].includes(category.toLowerCase()),
      catalog: {
        cost, multi: row.multi === true,
        available: row.buyer_product_status === true && row.seller_product_status === true &&
          (row.unlimited_stock === true || Number(row.stock) > 0),
        cutoffFrom: timePattern.test(cutoffFrom) ? cutoffFrom : null,
        cutoffTo: timePattern.test(cutoffTo) ? cutoffTo : null,
      },
    });
  }
  return Array.from(offers.values());
}

export async function syncDigiflazzCatalog() {
  const products = normalizeProviderCatalog(await getPriceList());
  if (!products.length) throw new Error("No valid Digiflazz products");
  const { data, error } = await getSupabaseAdmin().rpc("sync_digiflazz_catalog", { offers: products });
  if (error) throw error;
  return data as number;
}
