import { NextResponse } from "next/server";
import { affiliateAccount } from "@/lib/accountIdentity";

export async function GET(req: Request) {
  try {
    const account = await affiliateAccount(req);
    if (!account) return NextResponse.json({ error: "Verifikasi email dan masuk kembali" }, { status: 401 });
    return NextResponse.json({ role: account.affiliate ? "affiliate" : "customer" });
  } catch {
    return NextResponse.json({ error: "Peran akun belum bisa diperiksa" }, { status: 503 });
  }
}
