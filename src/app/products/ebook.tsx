"use client";

import { BookOpen, Check, ShoppingCart, Zap, ChevronDown } from "lucide-react";
import { useEffect, useState } from "react";
import { loadCategory } from "@/lib/publicCatalog";
import type { ProductRow } from "@/lib/types";
import { useRouter } from "next/navigation";
import { useCart } from "@/context/CartContext";

interface EbookProductsProps {
  onBack?: () => void; // Dibuat opsional karena tombolnya sudah dihapus
}

export default function EbookProducts({ onBack }: EbookProductsProps) {
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const { cart, addToCart, buyNow: buyNowContext } = useCart();
  const router = useRouter();

  // Load e-book products
  useEffect(() => {
    async function loadEbooks() {
      setLoading(true);
      setError(null);

      const { data, error } = await loadCategory("ebook", "price");

      if (error) {
        console.error("Load ebooks error:", error);
        setError("Gagal mengambil data e-book");
      } else {
        setProducts(data);
      }
      setLoading(false);
    }
    loadEbooks();
  }, []);

  // Handler untuk menambah ke keranjang
  function handleAddToCart(product: ProductRow) {
    const success = addToCart(product);
    if (!success) {
      alert("Gagal menambahkan ke keranjang.");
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
      alert("Gagal memproses pembelian.");
    }
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      
      {/* Header Section */}
      <div className="flex items-center gap-4 bg-purple-300 p-6 border-2 border-black shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]">
        <div>
          <h2 className="text-2xl font-black uppercase text-black flex items-center gap-2">
            <BookOpen className="w-6 h-6" /> E-book Premium
          </h2>
          <p className="text-sm font-bold text-black/70 mt-1">Pilih bacaan digital berdasarkan topik yang ingin kamu pelajari.</p>
        </div>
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
          <BookOpen className="w-16 h-16 mx-auto mb-4 text-black" />
          <h2 className="text-2xl font-black uppercase mb-2">Segera Hadir!</h2>
          <p className="font-bold text-gray-600">Kami sedang menyiapkan koleksi e-book premium terbaik untuk Anda.</p>
        </div>
      )}

      {/* Grid E-book */}
      {!loading && !error && products.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {products.map((ebook) => {
            const itemInCart = cart.find((item) => item.productId === ebook.id);
            const pricePerUnit = ebook.unit_count > 0 ? ebook.price / ebook.unit_count : ebook.price;
            const regularPrice = ebook.regular_price ?? ebook.price;
            const discount = regularPrice > ebook.price ? Math.round((1 - ebook.price / regularPrice) * 100) : 0;
            const isBundle = ebook.unit_count > 1;

            return (
              <div
                key={ebook.id}
                className="group flex flex-col h-full bg-white border-2 border-black rounded-xl overflow-hidden shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:-translate-y-1 hover:shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] transition-all duration-200"
              >
                {/* Kontainer Preview Gambar */}
                <div className="relative w-full aspect-[4/3] bg-gray-100 border-b-2 border-black overflow-hidden">
                  {ebook.image_url ? (
                    <img src={ebook.image_url} alt={ebook.name} className="w-full h-full object-cover" loading="lazy" />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-gray-400 gap-2">
                      <BookOpen className="w-12 h-12 opacity-50" />
                      <span className="text-xs font-bold uppercase tracking-wider text-black/40">No Cover</span>
                    </div>
                  )}
                  
                  {/* Badge Diskon / Bundle */}
                  <div className="absolute top-3 right-3 flex flex-col gap-2 items-end">
                    <span className="text-[10px] uppercase font-black tracking-wider px-2 py-1 bg-yellow-300 border-2 border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] text-black">
                      {isBundle ? "BUNDLE" : "E-BOOK"}
                    </span>
                    {discount > 0 && (
                      <span className="text-[10px] uppercase font-black tracking-wider px-2 py-1 bg-red-400 border-2 border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] text-black">
                        -{discount}%
                      </span>
                    )}
                  </div>
                </div>

                {/* Info Produk */}
                <div className="p-5 flex flex-col flex-grow">
                  <h3 className="font-black text-lg text-black mb-2 line-clamp-2 min-h-[3.5rem] uppercase leading-tight">
                    {ebook.name}
                  </h3>
                  
                  {/* ─── BAGIAN DESKRIPSI YANG DIPERBARUI ─── */}
                  <div className="flex-grow mb-4">
                    <p className="text-sm font-medium text-gray-600 line-clamp-2 mb-2">
                      {ebook.description || "Tidak ada deskripsi."}
                    </p>
                    
                    {/* Tombol Accordion (Hanya muncul jika deskripsi cukup panjang) */}
                    {ebook.description && ebook.description.length > 60 && (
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
                          {ebook.description}
                        </div>
                      </details>
                    )}
                  </div>

                  {/* Harga */}
                  <div className="mb-4 pt-4 border-t-2 border-black border-dashed">
                    {discount > 0 && (
                      <span className="text-xs font-bold text-gray-500 line-through block mb-1">
                        Rp {regularPrice.toLocaleString("id-ID")}
                      </span>
                    )}
                    <div className="flex flex-col">
                      <span className="text-xs font-bold text-gray-500 mb-0.5">Harga</span>
                      <span className="font-black text-xl text-black">
                        Rp {ebook.price.toLocaleString("id-ID")}
                      </span>
                    </div>
                    {ebook.unit_count > 1 && (
                      <p className="text-xs font-bold text-gray-500 mt-1">
                        Rp {pricePerUnit.toLocaleString("id-ID")} / e-book
                      </p>
                    )}
                  </div>

                  {/* Keuntungan (Fitur) */}
                  <div className="bg-cyan-100 border-2 border-black p-3 mb-4 space-y-1.5">
                    <p className="text-xs font-bold text-black flex items-start gap-1.5">
                      <Check size={14} className="shrink-0 mt-0.5" /> Download Instan Setelah Bayar
                    </p>
                    <p className="text-xs font-bold text-black flex items-start gap-1.5">
                      <Check size={14} className="shrink-0 mt-0.5" /> Akses Selamanya
                    </p>
                    <p className="text-xs font-bold text-black flex items-start gap-1.5">
                      <Check size={14} className="shrink-0 mt-0.5" /> {isBundle ? `Pilih ${ebook.unit_count} E-book Favorit` : "Konten Eksklusif & Premium"}
                    </p>
                  </div>

                  {/* Indikator di keranjang */}
                  {itemInCart && (
                    <div className="mb-4 px-3 py-2 bg-green-300 border-2 border-black text-center shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                      <span className="text-xs font-black uppercase text-black">
                        {itemInCart.quantity}x di keranjang
                      </span>
                    </div>
                  )}

                  {/* Tombol Aksi */}
                  <div className="mt-auto flex gap-2">
                    <button
                      onClick={() => handleBuyNow(ebook)}
                      className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-yellow-400 border-2 border-black text-black font-black uppercase text-sm shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:bg-yellow-500 active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all !outline-none !ring-0"
                    >
                      <Zap className="w-4 h-4" /> Beli
                    </button>
                    <button
                      onClick={() => handleAddToCart(ebook)}
                      className="w-11 h-11 flex items-center justify-center bg-white border-2 border-black text-black shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:bg-gray-50 active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all !outline-none !ring-0"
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