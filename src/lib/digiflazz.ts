// src/lib/digiflazz.ts
import crypto from "crypto";

const username = process.env.DIGIFLAZZ_USERNAME!;
const apiKey = process.env.DIGIFLAZZ_API_KEY!;
const isProduction = process.env.DIGIFLAZZ_IS_PRODUCTION === "true";

const BASE_URL = "https://api.digiflazz.com/v1";

// Fungsi untuk membuat signature MD5
export function createSignature(suffix: string): string {
  return crypto.createHash("md5").update(`${username}${apiKey}${suffix}`).digest("hex");
}

// Fungsi untuk mendapatkan daftar harga (Price List)
export async function getPriceList() {
  const sign = createSignature("pricelist");
  
  try {
    const response = await fetch(`${BASE_URL}/price-list`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        cmd: "prepaid",
        username,
        sign,
      }),
      cache: "no-store",
    });

    // TANGKAP ERROR ASLI DARI DIGIFLAZZ
    if (!response.ok) {
      const errorText = await response.text();
      console.error("🔴 [DIGIFLAZZ REJECTED]", errorText);
      throw new Error(`Digiflazz Error (${response.status}): ${errorText}`);
    }

    const json = await response.json();
    console.log("✅ [DIGIFLAZZ SUCCESS] Data produk berhasil ditarik.");
    return json.data;

  } catch (error: any) {
    console.error("🔴 [FETCH ERROR]", error.message);
    throw error; // Lempar error agar ditangkap oleh API Route
  }
}

// Fungsi untuk Cek Saldo
export async function checkBalance() {
  const sign = createSignature("deposit");
  const response = await fetch(`${BASE_URL}/cek-saldo`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      cmd: "deposit",
      username,
      sign,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Gagal cek saldo: ${errorText}`);
  }
  const json = await response.json();
  return json.data.deposit;
}

// Fungsi untuk melakukan Topup (Pembelian)
export async function topup(params: { sku: string; customerNo: string; refId: string; }) {
  const sign = createSignature(params.refId);
  
  const response = await fetch(`${BASE_URL}/transaction`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      username,
      buyer_sku_code: params.sku,
      customer_no: params.customerNo,
      ref_id: params.refId,
      sign,
      testing: !isProduction, 
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Gagal topup: ${errorText}`);
  }
  
  const json = await response.json();
  return json.data;
}