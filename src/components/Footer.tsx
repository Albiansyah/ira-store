"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Cpu, MessageCircle, Send, ArrowUp, ShieldCheck, Zap } from "lucide-react";
import { communityUrl, whatsappUrl } from "@/lib/storeInfo";

export default function Footer() {
  const path = usePathname();
  if (path === "/admin" || path.startsWith("/admin/")) return null;

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <footer className="bg-[#f4f4f0] border-t-4 border-black pt-16 pb-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Top Grid Section */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 lg:gap-8">
          
          {/* Brand & Newsletter */}
          <div className="lg:col-span-1 space-y-6">
            <Link href="/" className="flex items-center gap-2 group w-fit">
              <div className="bg-cyan-300 border-2 border-black p-1.5 rounded-lg shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] group-hover:-translate-y-0.5 transition-transform">
                <Cpu size={24} strokeWidth={2.5} className="text-black" aria-hidden="true" />
              </div>
              <span className="text-2xl font-black tracking-tighter uppercase">
                iStore<span className="text-gray-500">.com</span>
              </span>
            </Link>
            
            <p className="font-bold text-gray-600 leading-relaxed">
              Platform jual beli produk digital terlengkap di Indonesia. Akses instan, aman, dan terpercaya.
            </p>

            <div className="space-y-3">
              <h3 className="font-black uppercase text-sm">Dapatkan Info Promo</h3>
              <div className="flex flex-col gap-2">
                <input 
                  type="email" 
                  placeholder="Email kamu..." 
                  className="w-full bg-white border-2 border-black px-4 py-2.5 font-bold placeholder:text-gray-400 focus:outline-none focus:ring-0 focus:shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] focus:-translate-y-0.5 transition-all appearance-none"
                />
                <button className="w-full bg-yellow-400 border-2 border-black py-2.5 font-black uppercase text-sm shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:bg-yellow-500 active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all">
                  Berlangganan
                </button>
              </div>
            </div>
          </div>

          {/* Perusahaan */}
          <div>
            <h2 className="font-black uppercase text-lg mb-6 flex items-center gap-2">
              <span className="w-2 h-2 bg-black rounded-full"></span> Perusahaan
            </h2>
            <ul className="space-y-3">
              {[
                { name: "Tentang iStore.com", href: "/tentang" },
                { name: "Program Referral", href: "/affiliate" },
                { name: "Kebijakan & Privasi", href: "/kebijakan" }
              ].map((link) => (
                <li key={link.name}>
                  <Link 
                    href={link.href}
                    className="font-bold text-gray-600 hover:text-black hover:underline decoration-2 underline-offset-4 transition-all inline-block"
                  >
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Belanja & Bantuan */}
          <div>
            <h2 className="font-black uppercase text-lg mb-6 flex items-center gap-2">
              <span className="w-2 h-2 bg-black rounded-full"></span> Belanja & Bantuan
            </h2>
            <ul className="space-y-3">
              {[
                { name: "Katalog Produk", href: "/products" },
                { name: "Cek Transaksi", href: "/status" },
                { name: "FAQ", href: "/#faq" },
                { name: "Form Laporan", href: "/#tanya" },
                { name: "Akun Pelanggan", href: "/account" }
              ].map((link) => (
                <li key={link.name}>
                  <Link 
                    href={link.href}
                    className="font-bold text-gray-600 hover:text-black hover:underline decoration-2 underline-offset-4 transition-all inline-block"
                  >
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Komunitas & Trust */}
          <div>
            <h2 className="font-black uppercase text-lg mb-6 flex items-center gap-2">
              <span className="w-2 h-2 bg-black rounded-full"></span> Komunitas
            </h2>
            <div className="flex flex-col gap-3">
              <a 
                href={whatsappUrl} 
                target="_blank" 
                rel="noopener noreferrer"
                className="flex items-center gap-3 px-4 py-3 bg-white border-2 border-black font-bold text-sm shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:bg-green-300 active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all"
              >
                <div className="bg-green-400 p-1.5 border-2 border-black rounded-md">
                  <MessageCircle size={16} className="text-black" />
                </div>
                WhatsApp Bantuan
              </a>
              <a 
                href={communityUrl} 
                target="_blank" 
                rel="noopener noreferrer"
                className="flex items-center gap-3 px-4 py-3 bg-white border-2 border-black font-bold text-sm shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:bg-blue-300 active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all"
              >
                <div className="bg-blue-400 p-1.5 border-2 border-black rounded-md">
                  <Send size={16} className="text-black" />
                </div>
                Grup Telegram
              </a>
            </div>

            {/* Trust Badges */}
            <div className="mt-6 pt-6 border-t-2 border-black border-dashed flex items-center gap-4">
              <div className="flex items-center gap-1.5 font-black text-[10px] uppercase">
                <ShieldCheck size={16} /> Pembayaran Aman
              </div>
              <div className="flex items-center gap-1.5 font-black text-[10px] uppercase">
                <Zap size={16} /> Layanan 24/7
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-16 pt-6 border-t-4 border-black flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="font-black text-sm uppercase text-gray-600">
            &copy; {new Date().getFullYear()} iStore.com. Hak Cipta Dilindungi.
          </p>
          
          <button 
            onClick={scrollToTop}
            className="flex items-center gap-2 px-4 py-2 bg-white border-2 border-black font-black text-xs uppercase shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:bg-gray-50 active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all"
          >
            Kembali ke Atas <ArrowUp size={16} strokeWidth={3} />
          </button>
        </div>

      </div>
    </footer>
  );
}