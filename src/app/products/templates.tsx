"use client";

import { useEffect, useState } from "react";
import { loadCategory } from "@/lib/publicCatalog";
import type { ProductRow } from "@/lib/types";
import { useRouter } from "next/navigation";
import { useCart } from "@/context/CartContext";
import {
  LayoutTemplate,
  Monitor,
  ShoppingCart,
  Zap,
  Check,
  PackageOpen,
  ChevronDown
} from "lucide-react";

interface TemplateProductsProps {
  onBack?: () => void;
}

export default function TemplateProducts({ onBack }: TemplateProductsProps) {
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [loading, setLoading] = useState(true);

  const { addToCart, buyNow: buyNowContext } = useCart();
  const router = useRouter();

  useEffect(() => {
    async function loadProducts() {
      setLoading(true);
      const { data, error } = await loadCategory("template", "price");

      if (error) {
        console.error("Load template error:", error);
      } else {
        setProducts((data || []) as ProductRow[]);
      }
      setLoading(false);
    }
    loadProducts();
  }, []);

  function handleBuyNow(product: ProductRow) {
    const success = buyNowContext(product);
    if (success) {
      setTimeout(() => router.push("/checkout"), 100);
    }
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      
      {/* Header Section */}
      <div className="flex items-center gap-4 bg-orange-300 p-6 border-2 border-black shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]">
        <div>
          <h2 className="text-2xl font-black uppercase text-black flex items-center gap-2">
            <LayoutTemplate className="w-6 h-6" /> Template Premium
          </h2>
          <p className="text-sm font-bold text-black/70 mt-1">Template website siap pakai, responsif, dan SEO friendly.</p>
        </div>
      </div>

      {/* Product Grid Section */}
      <section className="min-h-[400px]">
        {/* Loading State (Skeleton) */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="bg-white border-2 border-black h-96 animate-pulse shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]" />
            ))}
          </div>
        ) : products.length === 0 ? (
          /* Empty State */
          <div className="bg-white border-4 border-black border-dashed p-16 text-center shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
            <PackageOpen className="w-16 h-16 mx-auto mb-4 text-black" />
            <h3 className="text-2xl font-black uppercase mb-2">Belum Ada Template</h3>
            <p className="font-bold text-gray-600 mb-6">Segera hadir template premium berkualitas tinggi.</p>
            <button
              onClick={onBack}
              className="px-6 py-3 bg-yellow-400 border-2 border-black font-black uppercase shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:bg-yellow-500 active:translate-x-[4px] active:translate-y-[4px] active:shadow-none transition-all !outline-none !ring-0"
            >
              Jelajahi Kategori Lain
            </button>
          </div>
        ) : (
          /* Grid Product */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {products.map((product) => {
              const displayPrice = product.price;
              const originalPrice = product.regular_price ?? displayPrice;
              const discountPercentage = originalPrice > displayPrice
                ? Math.round((1 - displayPrice / originalPrice) * 100) : 0;

              return (
                <div
                  key={product.id}
                  className="group flex flex-col h-full bg-white border-2 border-black rounded-xl overflow-hidden shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:-translate-y-1 hover:shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] transition-all duration-200"
                >
                  {/* Kontainer Preview Gambar */}
                  <div className="relative w-full aspect-[4/3] bg-gray-100 border-b-2 border-black overflow-hidden">
                    {product.image_url ? (
                      <img src={product.image_url} alt={product.name} className="w-full h-full object-cover" loading="lazy" />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center text-gray-400 gap-2">
                        <Monitor className="w-12 h-12 opacity-50" />
                        <span className="text-xs font-bold uppercase tracking-wider text-black/40">No Preview</span>
                      </div>
                    )}
                    
                    {/* Badge Diskon / Tipe */}
                    <div className="absolute top-3 right-3 flex flex-col gap-2 items-end">
                      <span className="text-[10px] uppercase font-black tracking-wider px-2 py-1 bg-orange-300 border-2 border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] text-black">
                        TEMPLATE
                      </span>
                      {discountPercentage > 0 && (
                        <span className="text-[10px] uppercase font-black tracking-wider px-2 py-1 bg-red-400 border-2 border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] text-black">
                          -{discountPercentage}%
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Content */}
                  <div className="p-5 flex flex-col flex-grow">
                    <h3 className="font-black text-lg text-black mb-2 line-clamp-2 min-h-[3.5rem] uppercase leading-tight" title={product.name}>
                      {product.name}
                    </h3>
                    
                    {/* ─── BAGIAN DESKRIPSI YANG DIPERBARUI ─── */}
                    <div className="flex-grow mb-4">
                      <p className="text-sm font-medium text-gray-600 line-clamp-2 mb-2">
                        {product.description || "Template premium siap pakai untuk website WordPress Anda. Ringan, SEO Friendly, dan mudah digunakan."}
                      </p>

                      {/* Tombol Accordion (Hanya muncul jika deskripsi cukup panjang) */}
                      {product.description && product.description.length > 60 && (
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
                            {product.description}
                          </div>
                        </details>
                      )}
                    </div>

                    {/* Features / Tags */}
                    <div className="flex flex-wrap gap-1.5 mb-4">
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-1 bg-cyan-300 border-2 border-black text-black uppercase">
                        <Check className="w-3 h-3" /> Responsive
                      </span>
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-1 bg-green-300 border-2 border-black text-black uppercase">
                        <Check className="w-3 h-3" /> SEO Ready
                      </span>
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-1 bg-purple-300 border-2 border-black text-black uppercase">
                        <Check className="w-3 h-3" /> Fast Load
                      </span>
                    </div>

                    {/* Price Section */}
                    <div className="mb-4 pt-4 border-t-2 border-black border-dashed mt-auto">
                      {discountPercentage > 0 && (
                        <span className="text-xs font-bold text-gray-500 line-through block mb-1">
                          Rp {originalPrice.toLocaleString("id-ID")}
                        </span>
                      )}
                      <div className="flex flex-col">
                        <span className="text-xs font-bold text-gray-500 mb-0.5">Harga</span>
                        <span className="font-black text-xl text-black">
                          Rp {displayPrice.toLocaleString("id-ID")}
                        </span>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="mt-auto flex gap-2">
                      <button
                        onClick={() => handleBuyNow(product)}
                        className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-yellow-400 border-2 border-black text-black font-black uppercase text-sm shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:bg-yellow-500 active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all !outline-none !ring-0"
                      >
                        <Zap className="w-4 h-4" /> Beli
                      </button>

                      <button
                        onClick={() => addToCart(product)}
                        className="w-11 h-11 flex items-center justify-center bg-white border-2 border-black text-black shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:bg-gray-50 active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all !outline-none !ring-0"
                        title="Tambah ke Keranjang"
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
      </section>
    </div>
  );
}