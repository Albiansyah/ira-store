import { NextRequest, NextResponse } from "next/server";
import { adminCookie, hasAdminSession } from "@/lib/adminSession";

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // ─── 1. CEK JIKA INI RUTE ADMIN ───
  if (pathname.startsWith("/admin")) {
    // Validasi Cookie Admin
    if (!hasAdminSession(req.cookies.get(adminCookie)?.value)) {
      return NextResponse.redirect(new URL("/login", req.url)); // Tendang ke login
    }
    return NextResponse.next(); // Loloskan Admin
  }

  // ─── 2. DAFTAR PUTIH (SELALU DIIZINKAN) ───
  // File statis, API internal, Halaman Maintenance, Halaman Login, dan Webhook Payment
  if (
    pathname.startsWith('/_next') ||
    pathname.includes('.') || 
    pathname === '/maintenance' ||
    pathname === '/login' ||
    pathname.startsWith('/api/admin') ||
    pathname.startsWith('/api/maintenance') ||
    (pathname === '/api/webhook/digiflazz' || pathname.startsWith('/api/webhooks')) ||
    pathname.startsWith('/api/orders/create') || 
    pathname.startsWith('/api/payments') || (pathname === '/api/cron/digiflazz' || pathname === '/api/cron/smm')
  ) {
    return NextResponse.next();
  }

  // ─── 3. CEK STATUS MAINTENANCE GLOBAL ───
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseKey) return NextResponse.next();

    const res = await fetch(`${supabaseUrl}/rest/v1/app_settings?key=eq.maintenance_mode&select=value`, {
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
      },
      cache: 'no-store',
    });

    const data = await res.json();

    // Jika Maintenance ON, blokir User Biasa & Mitra
    if (data && data.length > 0 && data[0].value === true) {
      return NextResponse.redirect(new URL('/maintenance', req.url));
    }
  } catch (err) {
    console.error('Gagal mengecek status maintenance:', err);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
};