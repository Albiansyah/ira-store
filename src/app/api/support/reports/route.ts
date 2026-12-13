import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseServerClient";

export async function POST(req: Request) {
  if (Number(req.headers.get("content-length")) > 12000) {
    return NextResponse.json({ error: "Laporan terlalu panjang" }, { status: 413 });
  }
  const body = await req.json().catch(() => null);
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const phone = typeof body?.phone === "string" ? body.phone.replace(/[\s()-]/g, "") : "";
  const reason = typeof body?.reason === "string" ? body.reason.trim() : "";
  if (body?.website || name.length < 2 || name.length > 100 || email.length > 200 ||
      !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !/^\+?\d{8,15}$/.test(phone) ||
      reason.length < 10 || reason.length > 2000) {
    return NextResponse.json({ error: "Isi nama, email, nomor HP, dan alasan laporan yang valid" }, { status: 400 });
  }
  try {
    const { data, error } = await getSupabaseAdmin().rpc("submit_store_report", {
      reporter_name: name, reporter_email: email, reporter_phone: phone, report_reason: reason,
    });
    if (error) throw error;
    if (!data) return NextResponse.json({ error: "Tunggu satu menit sebelum mengirim laporan lagi" }, { status: 429 });
    return NextResponse.json({ id: data }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Laporan belum tersimpan. Coba lagi atau hubungi tim lewat WhatsApp." }, { status: 503 });
  }
}
