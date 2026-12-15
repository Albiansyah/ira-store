import { NextRequest, NextResponse } from "next/server";
import { adminCookie, hasAdminSession } from "@/lib/adminSession";
import { syncDigiflazzCatalog } from "@/lib/digiflazzCatalog";

export async function POST(req: NextRequest) {
  if (!hasAdminSession(req.cookies.get(adminCookie)?.value)) {
    return NextResponse.json({ error: "Masuk sebagai admin" }, { status: 401 });
  }
  try {
    const count = await syncDigiflazzCatalog();
    return NextResponse.json({ count, message: "Ketersediaan penyedia diperbarui. Harga jual dan status publik tetap dikelola admin." });
  } catch {
    return NextResponse.json({ error: "Katalog Digiflazz belum bisa disinkronkan" }, { status: 503 });
  }
}
