export const smmDomains = ["instagram.com", "tiktok.com", "youtube.com", "youtu.be", "facebook.com", "fb.watch",
  "x.com", "twitter.com", "threads.net", "t.me", "telegram.me", "twitch.tv", "spotify.com", "soundcloud.com"] as const;

export type SmmPricing = { mode: "fixed" | "markup"; fixed_price: number; markup_bps: number; domain: string };
export type SmmService = { id: string; name: string; category: string; rate: string; min: number; max: number };
export type SmmSettings = { currency: "IDR" | "USD"; rupiah_rate: number };
export type SmmPublic = Pick<SmmService, "min" | "max"> & { domain: string };

export function rateUnits(rate: unknown) {
  if (typeof rate !== "string" || !/^\d{1,8}(?:\.\d{1,8})?$/.test(rate)) return null;
  const [integer, decimal = ""] = rate.split(".");
  const scaled = BigInt(integer + decimal.padEnd(8, "0"));
  return scaled > BigInt(0) ? scaled : null;
}

export function smmCostPerThousand(rate: unknown, rupiahRate: number) {
  const units = rateUnits(rate);
  if (!units || !Number.isSafeInteger(rupiahRate) || rupiahRate < 1 || rupiahRate > 100000) return null;
  const result = Number((units * BigInt(rupiahRate) + BigInt(99_999_999)) / BigInt(100_000_000));
  return result <= 100_000_000 ? result : null;
}

export function smmPricePerThousand(rate: unknown, settings: SmmSettings, price: SmmPricing) {
  const cost = smmCostPerThousand(rate, settings.rupiah_rate);
  if (!cost) return null;
  const perThousand = price.mode === "fixed" ? price.fixed_price
    : Math.ceil(cost * (10000 + price.markup_bps) / 10000);
  return Number.isSafeInteger(perThousand) && perThousand >= cost && perThousand <= 100_000_000 ? perThousand : null;
}

export function smmLineTotal(price: number, quantity: number) {
  return Math.ceil(price * quantity / 1000);
}

export function smmTarget(link: unknown, domain: string) {
  if (typeof link !== "string" || link.length > 1500 || !(smmDomains as readonly string[]).includes(domain)) return null;
  try {
    const url = new URL(link.trim());
    if (url.protocol !== "https:" || url.username || url.password || url.port ||
        (url.hostname !== domain && !url.hostname.endsWith("." + domain)) ||
        url.pathname === "/") return null;
    url.hash = "";
    return url.href;
  } catch {
    return null;
  }
}
