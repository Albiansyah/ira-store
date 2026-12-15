import { createHash } from "node:crypto";

const endpoint = "https://api.digiflazz.com/v1";

export function digiflazzMode() {
  const configured = process.env.DIGIFLAZZ_IS_PRODUCTION;
  return configured === "true" ? "live" : configured === "false" ? "test" : null;
}

export function digiflazzConfigured() {
  return Boolean(process.env.DIGIFLAZZ_USERNAME && process.env.DIGIFLAZZ_API_KEY &&
    process.env.DIGIFLAZZ_WEBHOOK_SECRET && digiflazzMode());
}

async function request(path: string, suffix: string, fields: object) {
  const username = process.env.DIGIFLAZZ_USERNAME;
  const key = process.env.DIGIFLAZZ_API_KEY;
  if (!username || !key) throw new Error("Digiflazz credentials unavailable");
  const sign = createHash("md5").update(username + key + suffix).digest("hex");
  const response = await fetch(endpoint + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...fields, username, sign }),
    cache: "no-store",
    signal: AbortSignal.timeout(7000),
  });
  if (!response.ok) throw new Error(`Digiflazz HTTP ${response.status}`);
  return (await response.json()).data;
}

export async function getPriceList(): Promise<unknown[]> {
  const data = await request("/price-list", "pricelist", { cmd: "prepaid" });
  if (!Array.isArray(data) || !data.length) throw new Error("Digiflazz price list unavailable");
  return data;
}

export async function digiflazzBalance() {
  const data = await request("/cek-saldo", "depo", { cmd: "deposit" });
  const deposit = data?.deposit;
  if ((typeof deposit !== "number" && typeof deposit !== "string") ||
      String(deposit).trim() === "" || !Number.isFinite(Number(deposit)) || Number(deposit) < 0) {
    throw new Error("Digiflazz balance unavailable");
  }
  return Number(deposit);
}

export async function lookupPln(customerNo: string) {
  return request("/inquiry-pln", customerNo, { customer_no: customerNo });
}

export type Submission = { sku: string; customerNo: string; refId: string; testing: boolean; maxCost: number };
export type ProviderResult = {
  ref_id: string;
  buyer_sku_code: string;
  customer_no: string;
  status: "Sukses" | "Pending" | "Gagal";
  sn?: string;
};

export function matchDigiflazzResult(value: unknown, expected: Submission): ProviderResult | null {
  if (!value || typeof value !== "object") return null;
  const result = value as ProviderResult;
  if (result.ref_id !== expected.refId || result.buyer_sku_code !== expected.sku ||
      String(result.customer_no) !== expected.customerNo ||
      !["Sukses", "Pending", "Gagal"].includes(result.status)) return null;
  return {
    ...result,
    sn: typeof result.sn === "string" ? result.sn.trim().slice(0, 512) : undefined,
  };
}

export async function topup(input: Submission) {
  const { sku, customerNo, refId, testing, maxCost } = input;
  if (digiflazzMode() !== (testing ? "test" : "live") || !digiflazzConfigured()) {
    throw new Error("Digiflazz mode mismatch or integration unavailable");
  }
  return request("/transaction", refId, {
    buyer_sku_code: sku,
    customer_no: customerNo,
    ref_id: refId,
    testing,
    max_price: maxCost,
    ...(customerNo.includes(".") ? { allow_dot: true } : {}),
  });
}
