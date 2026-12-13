import { NextResponse } from "next/server";
import { affiliateAccount } from "@/lib/accountIdentity";

export async function GET(req: Request) {
  try {
    const account = await affiliateAccount(req);
    if (!account) return NextResponse.json({ error: "Masuk dengan email terverifikasi" }, { status: 401 });
    const { db, affiliate } = account;
    if (!affiliate) return NextResponse.json({ error: "Akun mitra belum terdaftar" }, { status: 404 });
    if (affiliate.status !== "active") return NextResponse.json({ error: "Akun mitra belum aktif", suspended: affiliate.status === "suspended" }, { status: 403 });
    const { data, error } = await db.from("withdrawals").select("id, amount, bank_details, status, created_at")
      .eq("affiliate_id", affiliate.id).order("created_at", { ascending: false }).limit(10);
    if (error) throw error;
    return NextResponse.json({ success: true, affiliate, withdrawals: data });
  } catch {
    return NextResponse.json({ error: "Data mitra belum bisa dimuat" }, { status: 503 });
  }
}
