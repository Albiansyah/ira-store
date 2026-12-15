import { rateUnits, type SmmService } from "./smmPricing";

const endpoint = "https://indosmm.id/api/v2";

export function indoSmmConfigured() {
  return Boolean(process.env.INDOSMM_API_KEY?.trim());
}

export function indoSmmEnabled() {
  return indoSmmConfigured() && process.env.INDOSMM_ENABLE_ORDERS === "true";
}

async function request(action: string, fields: Record<string, string> = {}): Promise<unknown> {
  const key = process.env.INDOSMM_API_KEY?.trim();
  if (!key) throw new Error("IndoSMM API key unavailable");
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ key, action, ...fields }),
    signal: AbortSignal.timeout(8000),
    cache: "no-store",
    redirect: "error",
  });
  if (!response.ok) throw new Error("IndoSMM request failed");
  return response.json();
}

export async function getSmmBalance() {
  const data = await request("balance") as { balance?: unknown; currency?: unknown } | null;
  const balance = typeof data?.balance === "string" && /^\d+(?:\.\d+)?$/.test(data.balance) ? Number(data.balance) : NaN;
  const currency = typeof data?.currency === "string" ? data.currency.toUpperCase() : "";
  if (!Number.isFinite(balance) || balance < 0 || (currency !== "IDR" && currency !== "USD")) {
    throw new Error("IndoSMM currency or balance unavailable");
  }
  return { balance, currency } as const;
}

function catalogLabel(value: unknown, maxLength: number) {
  if (typeof value !== "string") return "";
  // PostgreSQL rejects unpaired UTF-16 surrogates in JSON. Count Unicode
  // characters when truncating so emoji at the boundary stay intact.
  const clean = value.replace(/[\uD800-\uDFFF]/gu, "\uFFFD").replace(/\p{Cc}+/gu, " ").trim();
  return Array.from(clean).slice(0, maxLength).join("").trimEnd();
}

export function normalizeSmmServices(raw: unknown): SmmService[] {
  if (!Array.isArray(raw)) throw new Error("Invalid IndoSMM catalog");
  const products = new Map<string, SmmService>();
  for (const value of raw) {
    if (!value || typeof value !== "object" || value.type !== "Default") continue;
    const id = String(value.service ?? "");
    const rate = typeof value.rate === "string" || typeof value.rate === "number" ? String(value.rate) : "";
    const min = Number(value.min);
    const max = Number(value.max);
    const name = catalogLabel(value.name, 120);
    if (!/^[1-9]\d{0,12}$/.test(id) || !name || !rateUnits(rate) ||
        !Number.isSafeInteger(min) || !Number.isSafeInteger(max) || min < 1 || min > max || max > 1_000_000) continue;
    products.set(id, { id, name, rate, min, max, category: catalogLabel(value.category, 120) });
  }
  if (!products.size) throw new Error("No supported IndoSMM services");
  return [...products.values()];
}

export async function getSmmServices() {
  return normalizeSmmServices(await request("services"));
}

export async function addSmmOrder(service: string, link: string, quantity: number) {
  if (!indoSmmEnabled()) throw new Error("IndoSMM sales disabled");
  return request("add", { service, link, quantity: String(quantity) });
}

export async function getSmmOrder(order: string) {
  return request("status", { order });
}

export function normalizeSmmStatus(raw: unknown, quantity: number, currency?: string): { status: "completed" | "processing" | "partial" | "failed" | "review"; remains: number } | null {
  if (!raw || typeof raw !== "object") return null;
  const data = raw as { status?: unknown; remains?: unknown; currency?: unknown };
  const status = typeof data.status === "string" ? data.status.trim().toLowerCase() : "";
  if (currency && typeof data.currency === "string" && data.currency.toUpperCase() !== currency) return null;
  if (data.remains == null || data.remains === "") return null;
  const remains = Number(data.remains);
  if (!Number.isSafeInteger(remains) || remains < 0 || remains > quantity) return null;
  if (status === "completed") return { status: remains === 0 ? "completed" : "review", remains };
  if (status === "partial") return { status: "partial", remains };
  if (status === "canceled" || status === "cancelled" || status === "failed") return { status: "failed", remains };
  if (["pending", "in progress", "processing"].includes(status)) return { status: "processing", remains };
  return null;
}
