"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, Cpu, ShoppingBag, UserRound, Menu, X, LayoutDashboard } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { supabase } from "@/lib/supabaseClient";

// 1. DIPANGKAS: Hanya menyisakan 4 menu prioritas
const shortcuts = [
  ["/products?category=ai_subscription", "Langganan AI"],
  ["/products?category=ppob", "Pulsa & PPOB"],
  ["/products?category=smm", "SMM"],
  ["/account/affiliate", "Program Mitra"],
  ["/#faq", "FAQ"],
];

export default function Header() {
  const path = usePathname();
  const { totalItems, setCartOpen } = useCart();
  const admin = path.startsWith("/admin");

  const [isExploreOpen, setIsExploreOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  
  // 2. STATE BARU: Untuk kontrol dropdown "Jelajahi" di versi Mobile
  const [isMobileExploreOpen, setIsMobileExploreOpen] = useState(false);
  
  // State untuk mendeteksi User
  const [user, setUser] = useState<any>(null);
  const [loadingUser, setLoadingUser] = useState(true);

  const dropdownRef = useRef<HTMLDivElement>(null);

  // Efek untuk menutup menu saat pindah halaman
  useEffect(() => {
    setIsExploreOpen(false);
    setIsMobileMenuOpen(false);
    setIsMobileExploreOpen(false); // Reset saat pindah halaman
  }, [path]);

  // Efek untuk mendeteksi sesi login Supabase
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user || null);
      setLoadingUser(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user || null);
    });

    return () => subscription.unsubscribe();
  }, []);

  // Efek untuk klik di luar dropdown (Desktop)
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsExploreOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <header className="sticky top-0 z-40 bg-[#f4f4f0] border-b-4 border-black w-full">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
        
        {/* LOGO */}
        <Link href="/" className="flex items-center gap-2 group shrink-0">
          <div className="bg-cyan-300 border-2 border-black p-1.5 rounded-lg shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] group-hover:-translate-y-0.5 transition-transform">
            <Cpu size={24} strokeWidth={2.5} className="text-black" aria-hidden="true" />
          </div>
          <span className="text-2xl font-black tracking-tighter uppercase">
            iStore<span className="text-gray-500">.com</span>
          </span>
        </Link>

        {/* NAVIGASI DESKTOP */}
        {!admin ? (
          <nav className="hidden md:flex items-center gap-2" aria-label="Navigasi utama">
            <Link href="/products" className={`px-4 py-2 font-bold text-sm uppercase border-2 transition-all ${path === "/products" ? "bg-yellow-300 border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] -translate-y-0.5" : "border-transparent hover:border-black hover:bg-white"}`}>Katalog</Link>
            <Link href="/status" className={`px-4 py-2 font-bold text-sm uppercase border-2 transition-all ${path === "/status" ? "bg-yellow-300 border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] -translate-y-0.5" : "border-transparent hover:border-black hover:bg-white"}`}>Cek Transaksi</Link>

            <div className="relative" ref={dropdownRef}>
              <button onClick={() => setIsExploreOpen(!isExploreOpen)} className={`flex items-center gap-1 px-4 py-2 font-bold text-sm uppercase border-2 transition-all ${isExploreOpen ? "bg-yellow-300 border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] -translate-y-0.5" : "border-transparent hover:border-black hover:bg-white"}`}>
                Jelajahi <ChevronDown size={16} className={`transition-transform duration-200 ${isExploreOpen ? "rotate-180" : ""}`} />
              </button>

              {isExploreOpen && (
                <div className="absolute top-full left-0 mt-2 w-56 bg-white border-2 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] rounded-lg overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150 z-50">
                  <ul className="flex flex-col py-1">
                    {shortcuts.map(([href, name]) => (
                      <li key={href}>
                        <Link href={href} className="block px-4 py-2.5 font-bold text-sm uppercase text-gray-700 hover:bg-cyan-300 hover:text-black transition-colors border-b-2 border-black/10 last:border-0">{name}</Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </nav>
        ) : (
          <div className="hidden md:block">
            <Link href="/admin/dashboard" className="px-4 py-2 font-black uppercase text-sm bg-black text-white rounded-lg">Dashboard Admin</Link>
          </div>
        )}

        {/* AREA KANAN DESKTOP */}
        <div className="hidden md:flex items-center gap-3">
          {loadingUser ? (
            <div className="w-32 h-10 bg-gray-200 border-2 border-black rounded-lg animate-pulse" />
          ) : user ? (
            <Link href="/account" className="flex items-center gap-2 px-4 py-2.5 bg-green-300 border-2 border-black rounded-lg font-black uppercase text-sm shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:bg-green-400 active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all">
              <LayoutDashboard size={18} strokeWidth={2.5} /> <span>Dashboard</span>
            </Link>
          ) : (
            <Link href="/login" className="flex items-center gap-2 px-4 py-2.5 bg-white border-2 border-black rounded-lg font-bold text-sm shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:bg-gray-50 active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all">
              <UserRound size={18} strokeWidth={2.5} /> <span>Masuk / Daftar</span>
            </Link>
          )}

          <button type="button" onClick={() => { setIsMobileMenuOpen(false); setCartOpen(true); }} className="relative flex items-center justify-center w-11 h-11 bg-cyan-300 border-2 border-black rounded-lg shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:bg-cyan-400 active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all" aria-label={`Keranjang, ${totalItems} item`}>
            <ShoppingBag size={20} strokeWidth={2.5} />
            {totalItems > 0 && <span className="absolute -top-2 -right-2 flex h-6 w-6 items-center justify-center rounded-full bg-red-500 border-2 border-black text-[10px] font-black text-white shadow-sm">{totalItems}</span>}
          </button>
        </div>

        {/* TOMBOL HAMBURGER MOBILE */}
        <button onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} className="md:hidden flex items-center justify-center w-11 h-11 bg-yellow-400 border-2 border-black rounded-lg shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all">
          {isMobileMenuOpen ? <X size={24} strokeWidth={2.5} /> : <Menu size={24} strokeWidth={2.5} />}
        </button>
      </div>

      {/* MENU MOBILE */}
      {isMobileMenuOpen && (
        <div className="md:hidden absolute top-20 left-0 w-full bg-[#f4f4f0] border-b-4 border-black shadow-lg p-4 animate-in slide-in-from-top-4 duration-200 z-40 max-h-[calc(100vh-5rem)] overflow-y-auto">
          <nav className="flex flex-col gap-3">
            {!admin ? (
              <>
                <Link href="/products" className="w-full px-4 py-3 bg-white border-2 border-black font-black uppercase shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] text-center active:translate-y-1">Katalog</Link>
                <Link href="/status" className="w-full px-4 py-3 bg-white border-2 border-black font-black uppercase shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] text-center active:translate-y-1">Cek Transaksi</Link>
                
                {/* 3. DROPDOWN MOBILE "JELAJAHI" YANG BARU */}
                <div className="border-2 border-black bg-white shadow-[3px_3px_0px_0px_rgba(0,0,0,1)]">
                  <button 
                    onClick={() => setIsMobileExploreOpen(!isMobileExploreOpen)} 
                    className="w-full flex items-center justify-between px-4 py-3 font-black uppercase text-sm"
                  >
                    Jelajahi
                    <ChevronDown size={18} className={`transition-transform duration-200 ${isMobileExploreOpen ? "rotate-180" : ""}`} />
                  </button>
                  
                  {isMobileExploreOpen && (
                    <div className="border-t-2 border-black bg-cyan-100 flex flex-col p-3 gap-2 animate-in slide-in-from-top-2 duration-200">
                      {shortcuts.map(([href, name]) => (
                        <Link 
                          key={href} 
                          href={href} 
                          className="w-full px-3 py-2.5 bg-white border-2 border-black font-bold text-xs uppercase shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] active:translate-y-0.5"
                        >
                          {name}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
                
                {/* TOMBOL AKUN MOBILE DINAMIS */}
                <div className="flex gap-3 mt-4">
                  {user ? (
                    <Link href="/account" className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-green-300 border-2 border-black font-black uppercase shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] active:translate-y-1 text-sm">
                      <LayoutDashboard size={18} /> Dashboard
                    </Link>
                  ) : (
                    <Link href="/login" className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-white border-2 border-black font-black uppercase shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] active:translate-y-1 text-sm">
                      <UserRound size={18} /> Masuk / Daftar
                    </Link>
                  )}
                  <button type="button" onClick={() => { setIsMobileMenuOpen(false); setCartOpen(true); }} className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-yellow-400 border-2 border-black font-black uppercase shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] active:translate-y-1 text-sm">
                    <ShoppingBag size={18} /> Keranjang ({totalItems})
                  </button>
                </div>
              </>
            ) : (
              <Link href="/admin/dashboard" className="w-full px-4 py-3 bg-black text-white border-2 border-black font-black uppercase text-center shadow-[3px_3px_0px_0px_rgba(0,0,0,1)]">Dashboard Admin</Link>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}