"use client";

import { Tags, Mail, TriangleAlert, ShoppingCart, Zap, PackageOpen, ChevronDown } from "lucide-react";
import { useEffect, useState } from "react";
import { loadCategory } from "@/lib/publicCatalog";
import type { ProductRow } from "@/lib/types";
import { useRouter } from "next/navigation";
import { useCart } from "@/context/CartContext";

interface GmailProductsProps {
  onBack?: () => void; // Dibuat opsional karena tombol back sudah dihapus
}

export default function GmailProducts({ onBack }: GmailProductsProps) {
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const { cart, addToCart, buyNow: buyNowContext, stockAvailable } = useCart();
  const router = useRouter();

  // Load products dari Supabase
  useEffect(() => {
    async function loadProducts() {
      setLoading(true);
      setError(null);

      const { data, error } = await loadCategory("gmail", "unit_count");

      if (error) {
        console.error("Load products error:", error);
        setError("Gagal mengambil data produk");
      } else {
        setProducts(data);
      }
      setLoading(false);
    }
    loadProducts();
  }, []);

  // Handler untuk menambah ke keranjang
  function handleAddToCart(product: ProductRow) {
    const success = addToCart(product);
    if (!success) {
      alert("Stok akun tidak cukup untuk menambah paket ini.");
    }
  }

  // Handler untuk beli sekarang
  function handleBuyNow(product: ProductRow) {
    const success = buyNowContext(product);
    if (success) {
      setTimeout(() => {
        router.push("/checkout");
      }, 100);
    } else {
      alert("Stok akun tidak cukup untuk paket ini.");
    }
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      
      {/* Header Section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-emerald-300 p-6 border-2 border-black shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]">
        <div>
          <h2 className="text-2xl font-black uppercase text-black flex items-center gap-2">
            <Mail className="w-6 h-6" /> Paket Akun Gmail
          </h2>
          <p className="text-sm font-bold text-black/70 mt-1">Pilih paket sesuai jumlah akun yang kamu perlukan.</p>
        </div>
        {stockAvailable !== null && (
          <div className="bg-white border-2 border-black px-4 py-2 font-black uppercase text-sm shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] shrink-0">
            {stockAvailable} Akun Tersedia
          </div>
        )}
      </div>

      {/* Status Loading (Skeleton) */}
      {loading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="bg-white border-2 border-black h-96 animate-pulse shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]" />
          ))}
        </div>
      )}

      {/* Status Error */}
      {error && (
        <div className="bg-red-400 border-2 border-black p-6 text-center shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
          <p className="text-black font-black uppercase text-lg">{error}</p>
        </div>
      )}

      {/* Status Produk Kosong */}
      {!loading && !error && products.length === 0 && (
        <div className="bg-white border-4 border-black border-dashed p-16 text-center shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
          <PackageOpen className="w-16 h-16 mx-auto mb-4 text-black" />
          <h2 className="text-2xl font-black uppercase mb-2">Belum Ada Produk</h2>
          <p className="font-bold text-gray-600">Admin belum menambahkan paket akun Gmail.</p>
        </div>
      )}

      {/* Status Stok Habis Keseluruhan */}
      {!loading && !error && stockAvailable === 0 && products.length > 0 && (
        <div className="bg-yellow-300 border-2 border-black p-6 text-center shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] flex items-center justify-center gap-3">
          <TriangleAlert className="w-6 h-6 text-black shrink-0" />
          <p className="text-black font-black uppercase text-sm">
            Stok akun sedang habis. Silakan hubungi admin untuk informasi lebih lanjut.
          </p>
        </div>
      )}

      {/* Grid Produk */}
      {!loading && !error && products.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {products.map((p) => {
            const isOutOfStock = stockAvailable !== null && stockAvailable === 0;
            const notEnoughStockForThisPackage = stockAvailable !== null && p.unit_count > stockAvailable;
            const disabled = isOutOfStock || notEnoughStockForThisPackage;

            const itemInCart = cart.find((item) => item.productId === p.id);
            const pricePerUnit = p.price / p.unit_count;
            const regularPrice = p.regular_price ?? p.price;
            const discount = regularPrice > p.price ? Math.round((1 - p.price / regularPrice) * 100) : 0;

            return (
              <div
                key={p.id}
                className={`group flex flex-col h-full bg-white border-2 border-black rounded-xl overflow-hidden transition-all duration-200 ${
                  disabled
                    ? "opacity-60 grayscale-[30%] shadow-none"
                    : "shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:-translate-y-1 hover:shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]"
                }`}
              >
                {/* Kontainer Preview Gambar */}
                <div className="relative w-full aspect-[4/3] bg-gray-100 border-b-2 border-black overflow-hidden">
                  {p.image_url ? (
                    <img src={p.image_url} alt={p.name} className="w-full h-full object-cover" loading="lazy" />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-gray-400 gap-2">
                      <Mail className="w-12 h-12 opacity-50" />
                      <span className="text-xs font-bold uppercase tracking-wider text-black/40">No Image</span>
                    </div>
                  )}
                  
                  {/* Badge Diskon / Tipe */}
                  <div className="absolute top-3 right-3 flex flex-col gap-2 items-end">
                    <span className="text-[10px] uppercase font-black tracking-wider px-2 py-1 bg-emerald-300 border-2 border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] text-black">
                      GMAIL
                    </span>
                    {discount > 0 && !disabled && (
                      <span className="text-[10px] uppercase font-black tracking-wider px-2 py-1 bg-red-400 border-2 border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] text-black">
                        -{discount}%
                      </span>
                    )}
                  </div>
                </div>

                {/* Info Produk */}
                <div className="p-5 flex flex-col flex-grow">
                  <h3 className="font-black text-lg text-black mb-1 line-clamp-2 min-h-[3.5rem] uppercase leading-tight">
                    {p.name}
                  </h3>
                  <p className="text-xs font-bold text-gray-500 mb-2">
                    {p.unit_count} akun siap pakai
                  </p>

                  {/* ─── BAGIAN DESKRIPSI YANG DIPERBARUI ─── */}
                  <div className="flex-grow mb-4">
                    <p className="text-sm font-medium text-gray-600 line-clamp-2 mb-2">
                      {p.description || "Tidak ada deskripsi."}
                    </p>
                    
                    {/* Tombol Accordion (Hanya muncul jika deskripsi cukup panjang) */}
                    {p.description && p.description.length > 60 && (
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
                          {p.description}
                        </div>
                      </details>
                    )}
                  </div>

                  {/* Harga */}
                  <div className="mb-4 pt-4 border-t-2 border-black border-dashed">
                    {discount > 0 && !disabled && (
                      <span className="text-xs font-bold text-gray-500 line-through block mb-1">
                        Rp {regularPrice.toLocaleString("id-ID")}
                      </span>
                    )}
                    <div className="flex flex-col">
                      <span className="text-xs font-bold text-gray-500 mb-0.5">Harga</span>
                      <span className="font-black text-xl text-black">
                        Rp {p.price.toLocaleString("id-ID")}
                      </span>
                    </div>
                    <p className="text-xs font-bold text-gray-500 mt-1">
                      Rp {pricePerUnit.toLocaleString("id-ID")} / akun
                    </p>
                  </div>

                  {/* Info Hemat (Jika >= 20) */}
                  {!disabled && p.unit_count >= 20 && (
                    <div className="bg-cyan-100 border-2 border-black p-2 mb-4">
                      <p className="text-xs font-bold text-black text-center">
                        Hemat Rp {(regularPrice - p.price).toLocaleString("id-ID")}!
                      </p>
                    </div>
                  )}

                  {/* Info Stok Tidak Cukup */}
                  {disabled && (
                    <div className="bg-red-400 border-2 border-black p-2 mb-4 flex items-center justify-center gap-1.5">
                      <TriangleAlert size={14} className="text-black shrink-0" />
                      <p className="text-xs font-black text-black uppercase">Stok tidak cukup</p>
                    </div>
                  )}

                  {/* Indikator di keranjang */}
                  {itemInCart && !disabled && (
                    <div className="mb-4 px-3 py-2 bg-green-300 border-2 border-black text-center shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                      <span className="text-xs font-black uppercase text-black">
                        {itemInCart.quantity}x di keranjang
                      </span>
                    </div>
                  )}

                  {/* Tombol Aksi */}
                  <div className="mt-auto flex gap-2">
                    <button
                      onClick={() => handleBuyNow(p)}
                      disabled={disabled}
                      className={`flex-1 flex items-center justify-center gap-2 py-2.5 border-2 border-black text-black font-black uppercase text-sm transition-all !outline-none !ring-0 ${
                        disabled
                          ? "bg-gray-300 cursor-not-allowed"
                          : "bg-yellow-400 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:bg-yellow-500 active:translate-x-[3px] active:translate-y-[3px] active:shadow-none"
                      }`}
                    >
                      <Zap className="w-4 h-4" /> Beli
                    </button>
                    <button
                      onClick={() => handleAddToCart(p)}
                      disabled={disabled}
                      className={`w-11 h-11 flex items-center justify-center border-2 border-black text-black transition-all !outline-none !ring-0 ${
                        disabled
                          ? "bg-gray-300 cursor-not-allowed"
                          : "bg-white shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:bg-gray-50 active:translate-x-[3px] active:translate-y-[3px] active:shadow-none"
                      }`}
                      title="Tambah ke keranjang"
                    >
                      <ShoppingCart className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}