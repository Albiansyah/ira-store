import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { affiliateAccount, affiliateProfile } from "@/lib/accountIdentity";

export async function POST(req: Request) {
  try {
    const account = await affiliateAccount(req);
    if (!account) return NextResponse.json({ error: "Masuk untuk melanjutkan" }, { status: 401 });
    if (account.affiliate) {
      if (account.affiliate.status !== "active") return NextResponse.json({ error: "Akun mitra belum aktif" }, { status: 403 });
      return NextResponse.json({ success: true, affiliate: account.affiliate });
    }

    const body = await req.json().catch(() => null);
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const whatsapp = typeof body?.whatsapp === "string" ? body.whatsapp.replace(/[\s()-]/g, "") : "";
    if (body?.action !== "register" || name.length < 2 || name.length > 100 || !/^\+?\d{8,15}$/.test(whatsapp)) {
      return NextResponse.json({ error: "Isi nama dan nomor WhatsApp yang valid" }, { status: 400 });
    }

    const { data, error } = await account.db.from("affiliates").insert({
      name, user_id: account.userId, email: account.email, whatsapp, referral_code: randomBytes(6).toString("hex").toUpperCase(),
      balance: 0, total_earned: 0, total_orders: 0, status: "active",
    }).select(affiliateProfile).single();
    if (error) return NextResponse.json({ error: "Pendaftaran mitra belum tersimpan. Jika sudah menjadi mitra, hubungi bantuan untuk menghubungkan akun lama." }, { status: 409 });
    return NextResponse.json({ success: true, affiliate: data }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Akun mitra belum bisa diproses" }, { status: 503 });
  }
}
