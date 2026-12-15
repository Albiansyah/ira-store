const endpoint = "https://borderpay.id/api/v1/payments";
export const slug = "istore-wfy1s3fj";
export const reference = /^[\w.-]{1,64}$/;

export function mode() {
  const key = process.env.BORDERPAY_API_KEY;
  if (key?.startsWith("bp_test_")) return "test";
  if (key?.startsWith("bp_live_")) return "live";
  throw new Error("Border Pay belum dikonfigurasi di server (API Key kosong)");
}

async function payment(path = "", body?: object) {
  mode();
  const res = await fetch(endpoint + path, {
    method: body ? "POST" : "GET",
    headers: { 
      Authorization: `Bearer ${process.env.BORDERPAY_API_KEY}`, 
      "Content-Type": "application/json" 
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    // Timeout 10 detik. Jika BorderPay lewat dari ini, akan throw TimeoutError
    signal: AbortSignal.timeout(10000), 
  });

  // Tangkap JSON response untuk melihat error asli dari BorderPay
  const json = await res.json().catch(() => null);

  if (!body && res.status === 404) return null;
  
  if (!res.ok) {
    // TAMPILKAN ERROR ASLI DARI BORDERPAY DI LOG VERCEL
    const errorMsg = json?.message || json?.error || `HTTP ${res.status}`;
    console.error("BorderPay API request failed", res.status);
    throw new Error(`BorderPay Error: ${errorMsg}`);
  }

  // Handle jika response dibungkus dalam { data: ... }
  return (json?.data ?? json) as { reference_id: string; pay_url?: string; status: string; order_amount: number; expires_at?: string };
}

export async function createPayment(id: string, amount: number) {
  // Fallback URL jika env var lupa diisi
  const baseUrl = process.env.APP_BASE_URL || process.env.NEXT_PUBLIC_APP_URL || "https://www.irastore.web.id";
  
  const redirect = new URL("/thank-you", baseUrl);
  redirect.searchParams.set("order", id);
  
  const session = await payment("", { 
    reference_id: id, 
    amount, 
    method: "qris", 
    return_url: redirect.href 
  });

  // Validasi response
  if (!session || session.reference_id !== id || !session.pay_url) {
    throw new Error("Sesi pembayaran tidak valid");
  }

  const url = new URL(session.pay_url);
  if (url.origin !== "https://borderpay.id") {
    throw new Error("URL pembayaran tidak valid (bukan dari borderpay.id)");
  }
  return { url: url.href, expiresAt: session.expires_at ?? null };
}

export async function readPayment(id: string) {
  const session = await payment("/" + encodeURIComponent(id));
  return session?.reference_id === id ? session : null;
}

export async function verifyPayment(id: string) {
  const verified = await readPayment(id);
  if (verified?.reference_id !== id || verified.status !== "paid" ||
      !Number.isSafeInteger(verified.order_amount) || verified.order_amount <= 0) return null;
  return verified.order_amount;
}