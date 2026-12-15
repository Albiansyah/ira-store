"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { 
  LayoutDashboard, ShoppingBag, Store, LogOut, Menu, X, Users, Search
} from "lucide-react";
import { supabase } from "@/lib/supabaseClient";

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState<string | null>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) {
        router.replace(pathname === "/account/orders" ? "/login?next=orders" : "/login");
      } else {
        setEmail(session.user.email ?? "User");
        setLoading(false);
      }
    });
  }, [pathname, router]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.replace("/login");
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f4f4f0]">
        <div className="font-black text-xl uppercase animate-pulse">Memuat Dashboard...</div>
      </div>
    );
  }

  const menuItems = [
    { name: "Ringkasan", href: "/account", icon: LayoutDashboard },
    { name: "Pesanan Saya", href: "/account/orders", icon: ShoppingBag },
    { name: "Cek Transaksi", href: "/account/status", icon: Search },
    // ⬇️ DIUBAH KE /products ⬇️
    { name: "Katalog Produk", href: "/products", icon: Store }, 
    { name: "Program Mitra", href: "/account/affiliate", icon: Users },
  ];

  return (
    <div className="w-full min-h-[calc(100vh-80px)] bg-[#f4f4f0] flex flex-col md:flex-row relative">
      
      {/* HEADER MOBILE (Hanya muncul di layar kecil) */}
      <div className="md:hidden w-full p-4 bg-white border-b-4 border-black flex justify-between items-center sticky top-0 z-50">
        <span className="font-black text-2xl uppercase tracking-tighter">iStore.</span>
        <button 
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} 
          className="p-2 border-2 border-black bg-yellow-400 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] active:translate-y-0.5 active:shadow-none"
        >
          {isMobileMenuOpen ? <X size={20} strokeWidth={3} /> : <Menu size={20} strokeWidth={3} />}
        </button>
      </div>

      {/* SIDEBAR */}
      <aside className={`
        ${isMobileMenuOpen ? "flex absolute top-[76px] left-0 w-full h-[calc(100vh-76px)]" : "hidden"} 
        md:flex md:static md:w-[280px] shrink-0 
        bg-white border-r-4 border-black p-6 flex-col z-40 overflow-y-auto
      `}>
        
        <div className="hidden md:block mb-8 border-b-4 border-black pb-6">
          <Link href="/" className="text-3xl font-black uppercase tracking-tighter hover:text-cyan-500 transition-colors">iStore.</Link>
          <p className="text-xs font-bold text-gray-600 mt-4 truncate bg-gray-100 px-4 py-3 border-2 border-black rounded-lg shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
            {email}
          </p>
        </div>

        <nav className="space-y-3 flex-1 mt-4 md:mt-0">
          {menuItems.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link 
                key={item.name} 
                href={item.href}
                onClick={() => setIsMobileMenuOpen(false)}
                className={`flex items-center gap-3 px-4 py-3 border-2 border-black rounded-xl font-black uppercase text-sm transition-all shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] active:translate-y-1 active:shadow-none ${
                  isActive ? "bg-cyan-300 text-black" : "bg-white hover:bg-gray-50 text-gray-600"
                }`}
              >
                <item.icon size={18} strokeWidth={3} className={isActive ? "text-black" : "text-gray-400"} />
                {item.name}
              </Link>
            )
          })}
        </nav>

        <div className="pt-6 border-t-4 border-black mt-6">
          <button 
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-red-400 border-2 border-black rounded-xl font-black uppercase text-sm shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:bg-red-500 active:translate-y-1 active:shadow-none transition-all"
          >
            <LogOut size={18} strokeWidth={3} /> Keluar Akun
          </button>
        </div>
      </aside>

      <main className="flex-1 min-w-0 p-4 sm:p-8 md:p-12 overflow-x-hidden">
        <div className="max-w-5xl mx-auto w-full">
          {children}
        </div>
      </main>

    </div>
  );
}