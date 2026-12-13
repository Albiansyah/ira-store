"use client";

import { useState, useEffect } from "react";
import { Download, Star, MonitorSmartphone, ChevronDown } from "lucide-react";
import { useRouter } from "next/navigation";

interface Product {
  id: string;
  name: string;
  description: string | null;
  price: number;
  unitCount: number;
  productType: string;
  imageUrl?: string | null;
}

interface AppPremiumProductsProps {
  onBack?: () => void;
}

export default function AppPremiumProducts({ onBack }: AppPremiumProductsProps) {
  const router = useRouter();
  const [apps, setApps] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // ─── FETCH DATA DARI BACKEND ───
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/products", { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error();
        const data = await res.json();
        // Filter hanya produk yang tipenya 'app'
        const appProducts = data.filter((p: Product) => p.productType === "app");
        setApps(appProducts);
      })
      .catch((err) => {
        if (!controller.signal.aborted) console.error("Gagal load data app:", err);
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });
    return () => controller.abort();
  }, []);

  const formatRupiah = (amount: number) => {
    return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 0 }).format(amount);
  };

  // ─── TAMPILAN LOADING (SKELETON) ───
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 animate-in fade-in duration-200">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="bg-white border-2 border-black h-96 animate-pulse shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      
      {/* Header Section */}
      <div className="flex items-center gap-4 bg-purple-300 p-6 border-2 border-black shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]">
        <div>
          <h2 className="text-2xl font-black uppercase text-black">App Premium</h2>
          <p className="text-sm font-bold text-black/70 mt-1">Aplikasi premium terbaik untuk Anda.</p>
        </div>
      </div>

      {apps.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {apps.map((app) => (
            <div
              key={app.id}
              className="group flex flex-col h-full bg-white border-2 border-black rounded-xl overflow-hidden shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:-translate-y-1 hover:shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] transition-all duration-200"
            >
              {/* Kontainer Preview Gambar */}
              <div className="relative w-full aspect-[4/3] bg-gray-100 border-b-2 border-black overflow-hidden">
                {app.imageUrl ? (
                  <img src={app.imageUrl} alt={app.name} className="w-full h-full object-cover" loading="lazy" />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center text-gray-400 gap-2">
                    <MonitorSmartphone className="w-12 h-12 opacity-50" />
                    <span className="text-xs font-bold uppercase tracking-wider text-black/40">No Image</span>
                  </div>
                )}
                <div className="absolute top-3 right-3">
                  <span className="text-[10px] uppercase font-black tracking-wider px-2 py-1 bg-purple-300 border-2 border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] text-black">
                    App
                  </span>
                </div>
              </div>

              {/* Konten Card */}
              <div className="p-5 flex flex-col flex-grow">
                <h3 className="font-black text-lg text-black mb-2 line-clamp-2 min-h-[3.5rem] uppercase leading-tight">
                  {app.name}
                </h3>
                
                {/* ─── BAGIAN DESKRIPSI YANG DIPERBARUI ─── */}
                <div className="flex-grow mb-4">
                  {/* Teks Deskripsi Singkat (Maksimal 2 baris) */}
                  <p className="text-sm font-medium text-gray-600 line-clamp-2 mb-2">
                    {app.description || "Tidak ada deskripsi."}
                  </p>
                  
                  {/* Tombol Accordion (Hanya muncul jika deskripsi cukup panjang) */}
                  {app.description && app.description.length > 60 && (
                    <details className="group/details">
                      <summary className="text-xs font-black uppercase text-cyan-600 hover:text-black cursor-pointer list-none flex items-center gap-1 select-none outline-none">
                        <span className="group-open/details:hidden flex items-center gap-1">
                          + Baca Selengkapnya <ChevronDown size={14} />
                        </span>
                        <span className="hidden group-open/details:flex items-center gap-1">
                          - Tutup Deskripsi <ChevronDown size={14} className="rotate-180" />
                        </span>
                      </summary>
                      <div className="mt-3 bg-[#f4f4f0] border-2 border-black p-3 rounded-lg text-xs sm:text-sm font-medium text-gray-700 leading-relaxed whitespace-pre-wrap animate-in slide-in-from-top-1 duration-200 max-h-48 overflow-y-auto">
                        {app.description}
                      </div>
                    </details>
                  )}
                </div>

                {/* Dummy Rating & Downloads (Silakan sesuaikan jika ada di DB) */}
                <div className="flex flex-wrap gap-2 mb-4">
                  <div className="flex items-center gap-1.5 text-xs font-bold bg-green-300 px-2 py-1 border-2 border-black">
                    <Star className="h-3 w-3 fill-black text-black" />
                    <span>4.8</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs font-bold bg-gray-200 px-2 py-1 border-2 border-black">
                    <Download className="h-3 w-3 text-black" />
                    <span>1.2k</span>
                  </div>
                </div>

                <div className="pt-4 border-t-2 border-black border-dashed mt-auto mb-4">
                  <span className="text-xs font-bold text-gray-500 mb-0.5 block">Harga</span>
                  <div className="font-black text-xl text-black">
                    {formatRupiah(app.price)}
                  </div>
                </div>

                <div className="mt-auto">
                  <button 
                    onClick={() => router.push('/checkout')} // Atau sesuaikan dengan fungsi handleAddToCart
                    className="w-full py-2.5 bg-yellow-400 border-2 border-black text-black font-black uppercase text-sm shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:bg-yellow-500 active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all !outline-none !ring-0"
                  >
                    Beli Sekarang
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-24 bg-white border-4 border-black border-dashed shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
          <MonitorSmartphone className="w-16 h-16 mx-auto mb-4 text-black" />
          <h3 className="text-2xl font-black mb-2 uppercase">Belum ada App Premium</h3>
          <p className="font-medium text-gray-600">Admin belum menambahkan produk aplikasi.</p>
        </div>
      )}
    </div>
  );
}