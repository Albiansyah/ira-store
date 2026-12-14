import { NextRequest, NextResponse } from "next/server";
import { adminCookie, hasAdminSession } from "@/lib/adminSession";

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // ─── 1. PROTEKSI ADMIN (Logika Asli Lo) ───
  if (pathname.startsWith("/admin/dashboard") || pathname.startsWith("/admin/orders")) {
    if (!hasAdminSession(req.cookies.get(adminCookie)?.value)) {
      return NextResponse.redirect(new URL("/account", req.url));
    }
    return NextResponse.next(); // Loloskan admin jika sesi valid
  }

  // ─── 2. JALUR YANG SELALU DIIZINKAN SAAT MAINTENANCE ───
  if (
    pathname.startsWith('/_next') ||
    pathname.includes('.') || 
    pathname === '/maintenance' ||
    pathname.startsWith('/api/admin') ||
    pathname === '/login' ||
    pathname === '/api/maintenance' ||
    pathname.startsWith('/api/webhooks') ||     // Biarkan BorderPay/Digiflazz masuk
    pathname.startsWith('/api/orders/create') || // Biarkan order masuk
    pathname.startsWith('/api/payments')         // Biarkan cek pembayaran
  ) {
    return NextResponse.next();
  }

  // ─── 3. CEK STATUS MAINTENANCE GLOBAL ───
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseKey) return NextResponse.next();

    // Query langsung ke REST API Supabase
    const res = await fetch(`${supabaseUrl}/rest/v1/app_settings?key=eq.maintenance_mode&select=value`, {
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
      },
      cache: 'no-store',
    });

    const data = await res.json();

    // Jika Maintenance ON, tendang semua user ke /maintenance
    if (data && data.length > 0 && data[0].value === true) {
      return NextResponse.redirect(new URL('/maintenance', req.url));
    }
  } catch (err) {
    console.error('Gagal mengecek status maintenance:', err);
    // Jika error (misal Supabase down), biarkan web jalan normal agar tidak mati total
  }

  return NextResponse.next();
}

// ─── 4. MATCHER DIPERLUAS ───
export const config = {
  matcher: [
    /*
     * Match semua request path KECUALI:
     * - _next/static (file statis)
     * - _next/image (optimasi gambar)
     * - favicon.ico (ikon web)
     */
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
};