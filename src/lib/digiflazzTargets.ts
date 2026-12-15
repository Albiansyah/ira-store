import { createHmac, timingSafeEqual } from "node:crypto";
import { digiflazzMode, lookupPln } from "./digiflazz";
import { normalizeTarget, parseTargetPolicy, type TargetCheck, type TargetPolicy } from "./digitalTargets";

type Product = { id: string; provider_sku: string; digiflazz_policy: unknown };
type Normalized = NonNullable<ReturnType<typeof normalizeTarget>>;
type Proof = Normalized & { productId: string; sku: string; policy: TargetPolicy; nickname: string | null; expires: number; checker?: "ihsangan-valid" };

export class TargetError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

function secret() {
  const key = process.env.DIGIFLAZZ_TARGET_SECRET;
  if (!key || key.length < 32) throw new TargetError("Pengecekan tujuan belum tersedia", 503);
  return key;
}

function sign(payload: string) {
  return createHmac("sha256", secret()).update(payload).digest();
}

function safeText(value: unknown) {
  return typeof value === "string" ? value.trim().replace(/[\u0000-\u001f\u007f]/g, "").slice(0, 100) : "";
}

function maskedName(name: string) {
  return name.split(/\s+/).map(word => word.slice(0, 1) + "***").join(" ");
}

function validApiBase() {
  const selected = process.env.VALID_NICKNAME_BASE_URL?.trim() ||
    (digiflazzMode() === "test" ? "https://api.isan.eu.org/nickname" : "");
  if (!selected) return null;
  try {
    const base = new URL(selected);
    if (base.protocol !== "https:" || base.username || base.password || base.search || base.hash) return null;
    return base;
  } catch {
    return null;
  }
}

export function nicknameLookupConfigured() {
  return validApiBase() !== null;
}

async function lookupGame(kind: "mlbb" | "freefire", target: Normalized) {
  const url = validApiBase();
  if (!url) throw new TargetError("Cek akun game belum tersedia", 503);
  url.pathname = url.pathname.replace(/\/+$/, "") + (kind === "mlbb" ? "/ml" : "/ff");
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: target.input, ...(target.zone ? { server: target.zone } : {}) }),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(7000),
    });
    if (!response.ok) throw new Error("Nickname lookup unavailable");
    const result = await response.json();
    if (typeof result?.success !== "boolean") throw new Error("Unexpected nickname response");
    const nickname = safeText(result.name);
    if (!result.success || !nickname) {
      throw new TargetError("Nickname belum ditemukan. Periksa User ID, Zone ID, dan region akun.", 422);
    }
    if (String(result.id) !== target.input || (kind === "mlbb" && String(result.server) !== target.zone)) {
      throw new Error("Nickname response did not match the requested target");
    }
    return nickname;
  } catch (error) {
    if (error instanceof TargetError) throw error;
    throw new TargetError("Cek akun game sedang tidak tersedia. Coba lagi.", 503);
  }
}

export async function checkTarget(product: Product, input: unknown, zone: unknown): Promise<TargetCheck> {
  secret();
  const policy = parseTargetPolicy(product.digiflazz_policy);
  if (!policy || !product.provider_sku) throw new TargetError("Produk belum tersedia untuk checkout", 409);
  const target = normalizeTarget(policy, input, zone);
  if (!target) throw new TargetError("Format tujuan tidak cocok untuk produk ini", 422);
  let nickname: string | null = null;
  let note = "Format nomor sesuai. Periksa kembali nomor tujuan sebelum bayar.";
  if (policy.kind === "mlbb" || policy.kind === "freefire") {
    nickname = await lookupGame(policy.kind, target);
    note = "Pastikan nickname cocok dengan akun penerima.";
  } else if (policy.kind === "pln") {
    const result = await lookupPln(target.input).catch(() => null);
    if (!result) throw new TargetError("Cek PLN sedang tidak tersedia. Coba lagi.", 503);
    if (result.status !== "Sukses" || result.rc !== "00") {
      throw new TargetError("Meter atau ID pelanggan PLN belum terverifikasi", 422);
    }
    if (String(result.customer_no) !== target.input || !safeText(result.name)) {
      throw new TargetError("Hasil inquiry PLN tidak sesuai", 503);
    }
    nickname = maskedName(safeText(result.name));
    note = safeText(result.segment_power) || "Pastikan ID pelanggan dan nama sesuai.";
  } else if (policy.kind === "voucher") {
    note = "Kode voucher akan muncul di Pesanan Saya setelah pengiriman berhasil.";
  }
  const proof: Proof = {
    ...target, productId: product.id, sku: product.provider_sku, policy, nickname, expires: Date.now() + 15 * 60_000,
    ...(policy.kind === "mlbb" || policy.kind === "freefire" ? { checker: "ihsangan-valid" as const } : {}),
  };
  const payload = Buffer.from(JSON.stringify(proof)).toString("base64url");
  return { input: target.input, zone: target.zone, destination: target.destination, nickname, note, token: payload + "." + sign(payload).toString("base64url") };
}

export function verifyTarget(product: Product, destination: unknown, token: unknown): Proof | null {
  if (typeof token !== "string" || token.length > 2500 || !/^[\w-]+\.[\w-]+$/.test(token)) return null;
  const [payload, signature] = token.split(".");
  const expected = sign(payload);
  const provided = Buffer.from(signature, "base64url");
  if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) return null;
  const proof: Proof = JSON.parse(Buffer.from(payload, "base64url").toString());
  const game = proof.policy.kind === "mlbb" || proof.policy.kind === "freefire";
  if ((game && proof.checker !== "ihsangan-valid") || proof.expires <= Date.now() || proof.destination !== destination ||
      proof.productId !== product.id || proof.sku !== product.provider_sku ||
      JSON.stringify(proof.policy) !== JSON.stringify(parseTargetPolicy(product.digiflazz_policy))) return null;
  return proof;
}
