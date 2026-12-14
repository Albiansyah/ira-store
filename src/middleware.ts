import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl

  // 1. IZINKAN AKSES KE: File statis, Next.js internal, Halaman maintenance, dan API status
  if (
    pathname.startsWith('/_next') ||
    pathname.includes('.') || 
    pathname === '/maintenance' ||
    pathname === '/api/maintenance-status'
  ) {
    return NextResponse.next()
  }

  // 2. IZINKAN ADMIN: Akses ke dashboard admin dan halaman login agar admin bisa masuk
  if (
    pathname.startsWith('/admin') ||
    pathname.startsWith('/api/admin') ||
    pathname === '/login'
  ) {
    return NextResponse.next()
  }

  // 3. IZINKAN TRANSAKSI: Webhook & Pembuatan Order tetap jalan agar transaksi masuk tercatat
  if (
    pathname.startsWith('/api/webhooks') ||
    pathname.startsWith('/api/orders/create') ||
    pathname.startsWith('/api/payments')
  ) {
    return NextResponse.next()
  }

  // 4. CEK STATUS MAINTENANCE KE SUPABASE
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

    if (!supabaseUrl || !supabaseKey) return NextResponse.next()

    // Query ringan ke Supabase untuk cek nilai maintenance_mode
    const res = await fetch(`${supabaseUrl}/rest/v1/app_settings?key=eq.maintenance_mode&select=value`, {
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
      },
      cache: 'no-store',
    })

    const data = await res.json()
    
    // Jika maintenance aktif (value = true)
    if (data && data.length > 0 && data[0].value === true) {
      // Tendang semua user (selain Admin & Webhook) ke halaman maintenance
      return NextResponse.redirect(new URL('/maintenance', req.url))
    }
  } catch (err) {
    console.error('Gagal mengecek status maintenance:', err)
    // Jika Supabase error, biarkan web jalan normal (fail open) agar tidak mati total
  }

  return NextResponse.next()
}

// Konfigurasi agar middleware berjalan di semua rute
export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
}