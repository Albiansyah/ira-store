"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { X, Search, ShoppingCart, Minus, Plus, Zap, Smartphone, PackageOpen, SlidersHorizontal, ChevronDown, Check, Gamepad2 } from "lucide-react";
import { useCart } from "@/context/CartContext";
import ProductMark, { productLabels } from "@/components/ProductMark";
import { ToastContainer, useToast } from "@/components/ui/Toast";

import GmailProducts from "./gmail";
import EbookProducts from "./ebook";
import TemplateProducts from "./templates";

interface Product {
  id: string;
  name: string;
  description: string | null;
  price: number;
  unitCount: number;
  productType: string;
  category?: string | null;
  imageUrl?: string | null;
  isActive: boolean;
  createdAt?: string;
}

type Category = "gmail" | "ebook" | "app" | "template" | "ppob" | "games" | "ai" | "ai_subscription";
type SortOption = "default" | "price-asc" | "price-desc" | "flash-sale" | "low-stock";

const SORT_OPTIONS = [
  { id: "default", label: "Urutkan: Default" },
  { id: "price-asc", label: "Harga: Termurah" },
  { id: "price-desc", label: "Harga: Termahal" },
  { id: "flash-sale", label: "Sedang Flash Sale" },
  { id: "low-stock", label: "Stok Tipis" },
];

// Fungsi Pendeteksi Game (Cek Kategori DB dulu, kalau kosong cek Nama Produk)
const isGameCategory = (cat: string | null | undefined, name: string) => {
  if (cat?.toLowerCase() === "games") return true;
  const gameKeywords = ["diamond", "free fire", "mobile legends", "pubg", "genshin", "valorant", "voucher", "uc"];
  return gameKeywords.some(k => name.toLowerCase().includes(k));
};

export default function ProductsPage() {
  const router = useRouter();
  const { toasts, addToast: showToast, removeToast } = useToast();
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  
  const [sortBy, setSortBy] = useState<SortOption>("default");
  const [isSortOpen, setIsSortOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const { addToCart, cart, updateQuantity } = useCart();
  const cartQuantities = Object.fromEntries(cart.map(item => [item.productId, item.quantity]));
  const [ppobModal, setPpobModal] = useState<{ isOpen: boolean; product: Product | null; action: "cart" | "buy" }>({ isOpen: false, product: null, action: "cart" });
  const [targetNumber, setTargetNumber] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/products", { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error();
        setAllProducts(await response.json());
      })
      .catch(() => { if (!controller.signal.aborted) setLoadError(true); })
      .finally(() => { if (!controller.signal.aborted) setIsLoading(false); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const category = params.get("category");
    if (category === "ai" || category === "ai_subscription" || category === "gmail" ||
        category === "template" || category === "ebook" || category === "ppob" || category === "games" || category === "app") {
      setSelectedCategory(category as Category);
    }
    setSearchQuery(params.get("q") ?? "");
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsSortOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const query = searchQuery.trim().toLowerCase();
  
  const showResults = Boolean(query) || selectedCategory === null ||
    selectedCategory === "ai" || selectedCategory === "ai_subscription" || selectedCategory === "app";
    
  // FILTER PRODUK (Sekarang pakai fallback nama)
  const filteredProducts = allProducts.filter(product => {
    if (!selectedCategory) return true;
    if (selectedCategory === "games") return product.productType === "ppob" && isGameCategory(product.category, product.name);
    if (selectedCategory === "ppob") return product.productType === "ppob" && !isGameCategory(product.category, product.name);
    return product.productType === selectedCategory;
  }).filter(product =>
    (!query || [product.name, product.description ?? ""].some(value => value.toLowerCase().includes(query)))
  );

  const visibleProducts = [...filteredProducts].sort((a, b) => {
    if (sortBy === "price-asc") return a.price - b.price;
    if (sortBy === "price-desc") return b.price - a.price;
    if (sortBy === "low-stock") return a.unitCount - b.unitCount;
    if (sortBy === "flash-sale") {
       const aFlash = (a as any).isFlashSale || a.price < 100000; 
       const bFlash = (b as any).isFlashSale || b.price < 100000;
       return aFlash === bFlash ? 0 : aFlash ? -1 : 1;
    }
    return 0; 
  });

  const formatRupiah = (amount: number) => {
    return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 0 }).format(amount);
  };

  const toProductRow = (product: Product, targetData?: string) => {
    return {
      id: product.id, name: product.name, unit_count: product.unitCount, price: product.price,
      product_type: product.productType, description: product.description, image_url: product.imageUrl,
      is_active: product.isActive, created_at: product.createdAt, target_data: targetData || null
    } as any;
  };

  const handleAddToCart = (product: Product, targetData?: string) => {
    if ((product.productType === 'ppob' || isGameCategory(product.category, product.name)) && !targetData) {
      setPpobModal({ isOpen: true, product, action: 'cart' });
      return false;
    }
    const ok = addToCart(toProductRow(product, targetData));
    if (!ok) showToast("Stok tidak cukup.", "error");
    else {
      showToast(`${product.name} ditambahkan!`, "success");
      setPpobModal({ isOpen: false, product: null, action: 'cart' });
      setTargetNumber("");
    }
    return ok;
  };

  const handleBuyNow = (product: Product, targetData?: string) => {
    if ((product.productType === 'ppob' || isGameCategory(product.category, product.name)) && !targetData) {
      setPpobModal({ isOpen: true, product, action: 'buy' });
      return;
    }
    if (!cartQuantities[product.id]) {
      const ok = handleAddToCart(product, targetData);
      if (!ok) return;
    }
    router.push("/checkout");
  };

  const handleSubmitPpob = () => {
    if (!targetNumber || targetNumber.length < 5) {
      showToast("Target ID / Nomor HP tidak valid (minimal 5 karakter)", "warning");
      return;
    }
    if (ppobModal.action === 'cart') handleAddToCart(ppobModal.product!, targetNumber);
    else handleBuyNow(ppobModal.product!, targetNumber);
  };

  const handleQuantityChange = (productId: string, change: number) => {
    const currentQty = cartQuantities[productId] || 0;
    const newQty = currentQty + change;
    const ok = updateQuantity(productId, newQty <= 0 ? 0 : newQty);
    if (!ok) showToast("Stok tidak cukup.", "error");
  };

  const ProductCard = ({ product }: { product: Product }) => {
    const inCart = (cartQuantities[product.id] || 0) > 0;
    const quantity = cartQuantities[product.id] || 0;
    const isGame = isGameCategory(product.category, product.name);

    return (
      <div className="group flex flex-col h-full bg-white border-2 border-black rounded-xl overflow-hidden shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:-translate-y-1 hover:shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] transition-all duration-200">
        
        {/* GAMBAR: Di-lock tingginya (h-48) agar seragam semua kartu */}
        <div className="relative w-full h-48 bg-gray-100 border-b-2 border-black overflow-hidden shrink-0">
          {product.imageUrl ? (
            <img src={product.imageUrl} alt={product.name} className="w-full h-full object-cover" loading="lazy" />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-gray-400 gap-2">
              <ProductMark type={product.productType as any} className="w-12 h-12 opacity-50" />
              <span className="text-xs font-bold uppercase tracking-wider text-black/40">No Image</span>
            </div>
          )}
          <div className="absolute top-3 right-3">
            <span className="text-[10px] uppercase font-black tracking-wider px-2 py-1 bg-yellow-300 border-2 border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] text-black">
              {isGame ? "GAME" : product.productType}
            </span>
          </div>
        </div>

        {/* KONTEN & TOMBOL: Pakai grow agar tombol selalu di bawah */}
        <div className="p-5 flex flex-col flex-grow">
          <h4 className="font-black text-lg text-black mb-2 line-clamp-2 min-h-[3.5rem] uppercase leading-tight">
            {product.name}
          </h4>
          
          {/* ─── BAGIAN DESKRIPSI YANG DIPERBARUI ─── */}
          <div className="flex-grow mb-4">
            {product.description ? (
              <>
                <p className="text-sm font-medium text-gray-600 line-clamp-2 mb-2">{product.description}</p>
                
                {/* Tombol Accordion (Hanya muncul jika deskripsi cukup panjang) */}
                {product.description.length > 60 && (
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
              </>
            ) : (
              <p className="text-sm font-medium text-gray-400 italic">Tidak ada deskripsi.</p>
            )}
          </div>

          <div className="flex items-end justify-between mb-4 pt-4 border-t-2 border-black border-dashed mt-auto">
            <div className="flex flex-col">
              <span className="text-xs font-bold text-gray-500 mb-0.5">Harga</span>
              <span className="font-black text-xl text-black">{formatRupiah(product.price)}</span>
            </div>
            {product.productType === "gmail" && product.unitCount > 0 && (
              <span className="text-xs font-bold text-black bg-green-300 px-2 py-1 border-2 border-black">
                Sisa {product.unitCount}
              </span>
            )}
          </div>

          <div className="space-y-3">
            {inCart && (
              <div className="flex items-center justify-between bg-white border-2 border-black p-1 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                <button onClick={() => handleQuantityChange(product.id, -1)} className="w-8 h-8 bg-gray-200 border-2 border-black flex items-center justify-center hover:bg-gray-300 active:translate-y-0.5" disabled={quantity <= 1}>
                  <Minus className="w-4 h-4" />
                </button>
                <span className="font-black text-black">{quantity}</span>
                <button onClick={() => handleQuantityChange(product.id, 1)} className="w-8 h-8 bg-green-400 border-2 border-black flex items-center justify-center hover:bg-green-500 active:translate-y-0.5" disabled={quantity >= product.unitCount}>
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            )}

            <div className="flex flex-col gap-2">
              {!inCart ? (
                <button onClick={() => handleAddToCart(product)} className="w-full flex items-center justify-center gap-2 px-3 py-2.5 bg-white text-black border-2 border-black font-bold text-base shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:bg-gray-50 active:translate-x-1 active:translate-y-1 active:shadow-none transition-all">
                  <ShoppingCart className="w-5 h-5" /> Keranjang
                </button>
              ) : (
                <button onClick={() => router.push("/checkout")} className="w-full flex items-center justify-center gap-2 px-3 py-2.5 bg-blue-300 text-black border-2 border-black font-bold text-base shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:bg-blue-400 active:translate-x-1 active:translate-y-1 active:shadow-none transition-all">
                  <ShoppingCart className="w-5 h-5" /> Checkout
                </button>
              )}

              <button onClick={() => handleBuyNow(product)} className="w-full flex items-center justify-center gap-2 px-3 py-2.5 bg-yellow-400 text-black border-2 border-black font-bold text-base shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:bg-yellow-500 active:translate-x-1 active:translate-y-1 active:shadow-none transition-all">
                <Zap className="w-5 h-5" /> Beli
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <main className="min-h-screen bg-[#f4f4f0] text-black pb-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12 pt-8">
        
        <div className="mb-8 space-y-6">
          <div>
            <h1 className="text-4xl font-black tracking-tight mb-2 uppercase">Katalog Produk</h1>
            <p className="font-medium text-gray-600">Temukan kebutuhan digital Anda dengan mudah dan cepat.</p>
          </div>

          <div className="flex flex-col md:flex-row gap-4 w-full">
            <div className="relative flex-1">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-black">
                <Search className="h-5 w-5 font-bold" />
              </div>
              <input 
                type="search" 
                placeholder="Cari nama produk atau kata kunci..." 
                value={searchQuery}
                onChange={event => setSearchQuery(event.target.value)} 
                className="w-full pl-11 pr-4 py-3 bg-white border-2 border-black rounded-lg text-black font-bold placeholder:text-gray-400 outline-none! ring-0! ring-offset-0! focus:shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]! focus:-translate-y-0.5 transition-all appearance-none" 
              />
            </div>
            
            <div className="relative w-full md:w-64 z-40" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setIsSortOpen(!isSortOpen)}
                className="w-full pl-11 pr-8 py-3 bg-white border-2 border-black rounded-lg text-black font-bold text-left flex items-center justify-between outline-none! ring-0! ring-offset-0! focus:shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]! focus:-translate-y-0.5 transition-all appearance-none"
              >
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-black">
                  <SlidersHorizontal className="h-5 w-5 font-bold" />
                </div>
                <span className="truncate">{SORT_OPTIONS.find(o => o.id === sortBy)?.label}</span>
                <ChevronDown className={`w-4 h-4 text-black font-bold transition-transform duration-200 ${isSortOpen ? 'rotate-180' : ''}`} />
              </button>

              {isSortOpen && (
                <div className="absolute top-full left-0 mt-2 w-full bg-white border-2 border-black rounded-lg shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150">
                  {SORT_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => {
                        setSortBy(opt.id as SortOption);
                        setIsSortOpen(false);
                      }}
                      className={`w-full text-left px-4 py-3 font-bold text-sm flex items-center justify-between border-b-2 border-black border-opacity-20 last:border-b-0 transition-colors ${
                        sortBy === opt.id ? "bg-yellow-300 text-black" : "text-gray-700 hover:bg-gray-100 hover:text-black"
                      }`}
                    >
                      {opt.label}
                      {sortBy === opt.id && <Check className="w-4 h-4 text-black" />}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <nav className="flex flex-wrap gap-2 sm:gap-3 pb-2" aria-label="Kategori produk">
            <button 
              onClick={() => setSelectedCategory(null)}
              className={`px-4 sm:px-5 py-2 border-2 border-black font-bold text-xs sm:text-sm shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] transition-all outline-none! ring-0! appearance-none ${
                selectedCategory === null 
                  ? "bg-yellow-400 translate-x-1 translate-y-1 shadow-none" 
                  : "bg-white hover:-translate-y-0.5 hover:shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]"
              }`}
            >
              Semua Kategori
            </button>
            {(["ai_subscription", "ai", "gmail", "template", "ebook", "ppob", "games", "app"] as const).map(type => (
              <button 
                key={type} 
                onClick={() => setSelectedCategory(type)}
                className={`px-4 sm:px-5 py-2 border-2 border-black font-bold text-xs sm:text-sm shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] transition-all outline-none! ring-0! appearance-none ${
                  selectedCategory === type 
                    ? "bg-yellow-400 translate-x-1 translate-y-1 shadow-none" 
                    : "bg-white hover:-translate-y-0.5 hover:shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]"
                }`}
              >
                {type === "games" ? "Voucher Game" : (productLabels as any)[type] || type}
              </button>
            ))}
          </nav>
        </div>

        {loadError && <p role="alert" className="my-4 text-white font-bold bg-red-500 p-4 border-2 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">Katalog gagal dimuat.</p>}
        
        {showResults ? (
          <div className="space-y-8">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b-4 border-black border-dashed pb-4">
              <h2 className="text-2xl font-black uppercase">
                {searchQuery ? `Hasil: "${searchQuery}"` : selectedCategory ? (productLabels as any)[selectedCategory] || selectedCategory : "Semua Produk"}
              </h2>
              {visibleProducts.length > 0 && <span className="font-bold bg-black text-white px-3 py-1 text-sm">{visibleProducts.length} produk</span>}
            </div>

            {isLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="bg-white border-2 border-black h-96 animate-pulse shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]" />
                ))}
              </div>
            ) : visibleProducts.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {visibleProducts.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            ) : (
              <div className="text-center py-24 bg-white border-4 border-black border-dashed shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
                <PackageOpen className="w-16 h-16 mx-auto mb-4 text-black" />
                <h3 className="text-2xl font-black mb-2 uppercase">Produk tidak ditemukan</h3>
                <p className="font-medium text-gray-600 mb-6">Coba kata kunci lain atau ubah filter.</p>
                <button 
                  onClick={() => { setSearchQuery(""); setSelectedCategory(null); setSortBy("default"); }} 
                  className="px-6 py-3 bg-yellow-400 border-2 border-black font-black uppercase shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:bg-yellow-500 active:translate-x-1 active:translate-y-1 active:shadow-none transition-all outline-none! ring-0!"
                >
                  Reset Semua Filter
                </button>
              </div>
            )}
          </div>
        ) : (
          <div>
            {selectedCategory === "gmail" && <GmailProducts onBack={() => setSelectedCategory(null)} />}
            {selectedCategory === "ebook" && <EbookProducts onBack={() => setSelectedCategory(null)} />}
            {selectedCategory === "template" && <TemplateProducts onBack={() => setSelectedCategory(null)} />}

            {selectedCategory === "ppob" && (
              <div className="space-y-8 animate-in fade-in duration-200">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-cyan-300 p-6 border-2 border-black shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]">
                  <div className="flex items-center gap-5">
                    <div className="w-14 h-14 bg-white border-2 border-black flex items-center justify-center shrink-0">
                      <Smartphone className="w-7 h-7 text-black" />
                    </div>
                    <div>
                      <h3 className="text-2xl font-black text-black uppercase">Pulsa & PPOB</h3>
                      <p className="text-sm font-bold text-black/70 mt-1">Topup otomatis 24 Jam Non-stop.</p>
                    </div>
                  </div>
                </div>

                {allProducts.filter(p => p.productType === 'ppob' && !isGameCategory(p.category, p.name)).length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                    {allProducts.filter(p => p.productType === 'ppob' && !isGameCategory(p.category, p.name)).map((product) => (
                      <ProductCard key={product.id} product={product} />
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-20 bg-white border-2 border-black shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]">
                    <h3 className="text-xl font-black mb-2 uppercase">Belum ada produk PPOB</h3>
                  </div>
                )}
              </div>
            )}

            {selectedCategory === "games" && (
              <div className="space-y-8 animate-in fade-in duration-200">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-purple-300 p-6 border-2 border-black shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]">
                  <div className="flex items-center gap-5">
                    <div className="w-14 h-14 bg-white border-2 border-black flex items-center justify-center shrink-0">
                      <Gamepad2 className="w-7 h-7 text-black" />
                    </div>
                    <div>
                      <h3 className="text-2xl font-black text-black uppercase">Voucher Game</h3>
                      <p className="text-sm font-bold text-black/70 mt-1">Topup Diamond, UC, dan Voucher Game favoritmu.</p>
                    </div>
                  </div>
                </div>

                {allProducts.filter(p => isGameCategory(p.category, p.name)).length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                    {allProducts.filter(p => isGameCategory(p.category, p.name)).map((product) => (
                      <ProductCard key={product.id} product={product} />
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-20 bg-white border-2 border-black shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]">
                    <h3 className="text-xl font-black mb-2 uppercase">Belum ada produk Voucher Game</h3>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      <ToastContainer toasts={toasts} onRemove={removeToast} />

      {ppobModal.isOpen && ppobModal.product && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white border-4 border-black p-8 w-full max-w-md shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] relative animate-in zoom-in-95 duration-200">
            <button
              onClick={() => { setPpobModal({ isOpen: false, product: null, action: 'cart' }); setTargetNumber(""); }}
              className="absolute top-4 right-4 text-black bg-gray-200 border-2 border-black p-1 hover:bg-gray-300 active:translate-y-0.5 outline-none! ring-0!"
            >
              <X className="w-5 h-5 font-bold" />
            </button>

            <div className="mb-6">
              <h3 className="text-2xl font-black text-black mb-2 uppercase">Target Topup</h3>
              <p className="text-sm font-bold text-gray-600">
                Masukkan tujuan untuk: <br/>
                <span className="text-black bg-yellow-300 px-1 mt-1 inline-block border border-black">{ppobModal.product.name}</span>
              </p>
            </div>

            <div className="space-y-5">
              <div>
                <label className="block text-sm font-black text-black mb-2 uppercase">
                  {isGameCategory(ppobModal.product.category, ppobModal.product.name) ? 'ID Game / Zone ID' : 'Nomor HP Tujuan'}
                </label>
                <input
                  type="text"
                  placeholder={isGameCategory(ppobModal.product.category, ppobModal.product.name) ? "Contoh: 12345678 (1234)" : "081234567890"}
                  value={targetNumber}
                  onChange={(e) => setTargetNumber(e.target.value)}
                  className="w-full bg-white border-2 border-black px-4 py-3 text-black font-bold placeholder:text-gray-300 outline-none! ring-0! ring-offset-0! focus:shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]! focus:-translate-y-0.5 transition-all appearance-none"
                  autoFocus
                />
              </div>

              <button
                onClick={handleSubmitPpob}
                className="w-full py-3.5 bg-green-400 border-2 border-black text-black font-black uppercase shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:bg-green-500 active:translate-x-1 active:translate-y-1 active:shadow-none transition-all outline-none! ring-0!"
              >
                Lanjutkan
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}