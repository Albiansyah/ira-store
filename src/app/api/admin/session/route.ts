import { NextRequest, NextResponse } from "next/server";
import { adminCookie, adminCredentials, equalSecret, issueAdminSession } from "@/lib/adminSession";

export async function POST(req: NextRequest) {
  const input = await req.json().catch(() => null);
  const { username, password, secret } = adminCredentials();
  if (!username || !password || !secret) {
    return NextResponse.json({ error: "Akun admin belum dikonfigurasi di server" }, { status: 503 });
  }
  if (typeof input?.username !== "string" || typeof input?.password !== "string" ||
      !equalSecret(input.username, username) || !equalSecret(input.password, password)) {
    return NextResponse.json({ error: "Username atau password salah" }, { status: 401 });
  }
  const { value, maxAge } = issueAdminSession(secret);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(adminCookie, value, { httpOnly: true, secure: req.nextUrl.protocol === "https:", sameSite: "strict", path: "/", maxAge });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(adminCookie);
  return res;
}
