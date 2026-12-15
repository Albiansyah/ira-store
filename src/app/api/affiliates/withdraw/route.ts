import { NextResponse } from "next/server";
import { affiliateAccount } from "@/lib/accountIdentity";

export async function POST(req: Request) {
  try {
    const account = await affiliateAccount(req);
    if (!account?.affiliate) return NextResponse.json({ error: "Masuk sebagai mitra" }, { status: 401 });
    if (account.affiliate.status !== "active") return NextResponse.json({ error: "Akun mitra belum aktif" }, { status: 403 });
    const body = await req.json().catch(() => null);
    const amount = Number(body?.amount);
    const bank = typeof body?.bankDetails === "string" ? body.bankDetails.trim() : "";
    if (!Number.isSafeInteger(amount) || amount < 50000 || amount > 2147483647 || bank.length < 5 || bank.length > 500) {
      return NextResponse.json({ error: "Minimal penarikan Rp50.000. Periksa informasi rekening." }, { status: 400 });
    }
    const { data, error } = await account.db.rpc("request_affiliate_withdrawal", {
      partner_email: account.affiliate.email, requested_amount: amount, requested_bank: bank,
    });
    if (error) throw error;
    if (!data) return NextResponse.json({ error: "Saldo tidak mencukupi atau akun tidak aktif" }, { status: 409 });
    return NextResponse.json({ success: true, ...data });
  } catch {
    return NextResponse.json({ error: "Penarikan belum dapat diproses" }, { status: 503 });
  }
}
