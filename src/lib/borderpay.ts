const endpoint = "https://borderpay.id/api/v1/payments";
export const slug = "istore-wfy1s3fj";
export const reference = /^[\w.-]{1,64}$/;

export function mode() {
  const key = process.env.BORDERPAY_API_KEY;
  if (key?.startsWith("bp_test_")) return "test";
  if (key?.startsWith("bp_live_")) return "live";
  throw new Error("Border Pay belum dikonfigurasi");
}

async function payment(path = "", body?: object) {
  mode();
  const res = await fetch(endpoint + path, {
    method: body ? "POST" : "GET",
    headers: { Authorization: `Bearer ${process.env.BORDERPAY_API_KEY}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });
  if (!body && res.status === 404) return null;
  if (!res.ok) throw new Error(`Border Pay HTTP ${res.status}`);
  return await res.json() as { reference_id: string; pay_url?: string; status: string; order_amount: number };
}

export async function createPayment(id: string, amount: number) {
  const redirect = new URL("/thank-you", process.env.APP_BASE_URL ?? process.env.NEXT_PUBLIC_APP_URL);
  redirect.searchParams.set("order", id);
  const session = await payment("", { reference_id: id, amount, method: "qris", return_url: redirect.href });
  if (session?.reference_id !== id || !session.pay_url) throw new Error("Sesi pembayaran tidak valid");
  const url = new URL(session.pay_url);
  if (url.origin !== "https://borderpay.id") throw new Error("URL pembayaran tidak valid");
  return url.href;
}

export async function verifyPayment(id: string) {
  const verified = await payment("/" + encodeURIComponent(id));
  if (verified?.reference_id !== id || verified.status !== "paid" ||
      !Number.isSafeInteger(verified.order_amount) || verified.order_amount <= 0) return null;
  return verified.order_amount;
}
