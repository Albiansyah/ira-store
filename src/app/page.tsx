"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowDown, ArrowRight, ArrowUpRight, QrCode, ShoppingBag, MessageCircle, ShieldCheck, Zap, Sparkles, Monitor, CreditCard } from "lucide-react";
import StorePromotion from "@/components/StorePromotion";
import HelpTopics from "@/components/HelpTopics";
import { SupportForm } from "@/components/StoreSupport";
import ProductMark, { productLabels } from "@/components/ProductMark";
import { supabase } from "@/lib/supabaseClient";

type Product = { id: string; name: string; description: string | null; price: number; productType: string; imageUrl: string | null };
const currency = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });

const sections = [
  { type: "smm", title: "SMM", detail: "Layanan media sosial berdasarkan tautan dan jumlah", tone: "mint", bg: "bg-cyan-300" },
  { type: "ai_subscription", title: "Langganan AI", detail: "Akses alat AI premium untuk kerja dan belajar", tone: "lime", bg: "bg-lime-300" },
  { type: "ai", title: "Produk AI", detail: "Perangkat dan kebutuhan digital berbasis AI", tone: "lavender", bg: "bg-purple-300" },
  { type: "gmail", title: "Akun Email", detail: "Pilih paket akun Gmail sesuai kebutuhanmu", tone: "peach", bg: "bg-orange-300" },
  { type: "template", title: "Template", detail: "Mulai proyek website dengan materi siap pakai", tone: "sky", bg: "bg-cyan-300" },
  { type: "ebook", title: "E-book", detail: "Bacaan digital untuk belajar mandiri", tone: "cream", bg: "bg-yellow-200" },
  { type: "ppob", title: "Pulsa & PPOB", detail: "Isi ulang pulsa, data, dan e-wallet 24 jam", tone: "mint", bg: "bg-green-300" },
];

export default function LandingPage() {
  const [products, setProducts] = useState<Product[] | null>(null);
  const [maintenance, setMaintenance] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/products", { signal: controller.signal })
      .then(response => response.ok ? response.json() : [])
      .then(data => setProducts(data.slice(0, 4)))
      .catch(() => { if (!controller.signal.aborted) setProducts([]); });
    void supabase.from("app_settings").select("value").eq("key", "maintenance_mode")
      .abortSignal(controller.signal).maybeSingle().then(({ data }) => setMaintenance(data?.value === true));
    return () => controller.abort();
  }, []);

  if (maintenance) {
    return (
      <main className="min-h-screen bg-[#f4f4f0] flex items-center justify-center p-4">
        <div className="bg-white border-4 border-black p-12 text-center shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] max-w-lg">
          <h1 className="text-3xl font-black uppercase mb-4">Toko Sedang Perawatan</h1>
          <p className="font-bold text-gray-600">Kami sedang melakukan pembaruan sistem. Silakan kembali beberapa saat lagi.</p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f4f4f0] text-black pb-20">
      
      <StorePromotion />

      {/* ─── HERO SECTION (Kiri Teks, Kanan Animasi) ─── */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-20 lg:pt-20 lg:pb-28">
        <div className="grid md:grid-cols-2 gap-12 items-center">
          
          {/* Sisi Kiri: Teks & Tombol */}
          <div className="space-y-8">
            <div className="inline-block bg-yellow-300 border-2 border-black px-4 py-1.5 font-black uppercase text-sm shadow-[3px_3px_0px_0px_rgba(0,0,0,1)]">
              #1 Toko Digital Terpercaya
            </div>
            
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black uppercase leading-[1.1] tracking-tight">
              Solusi Lengkap <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-black to-gray-600">Produk Digital</span> <br />
              Anda.
            </h1>
            
            <p className="text-lg font-medium text-gray-700 leading-relaxed max-w-lg">
              Platform jual beli produk digital terlengkap di Indonesia. Dapatkan akses instan ke akun premium, langganan AI (ChatGPT, Midjourney), template WordPress, e-book eksklusif, hingga layanan isi ulang PPOB 24 jam.
            </p>
            
            <div className="flex flex-col sm:flex-row items-center gap-4 pt-4">
              <Link 
                href="/products" 
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-8 py-4 bg-yellow-400 border-2 border-black font-black uppercase text-base shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:bg-yellow-500 active:translate-x-[4px] active:translate-y-[4px] active:shadow-none transition-all"
              >
                Buka Katalog <ArrowUpRight size={20} />
              </Link>
              <a 
                href="#kategori" 
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-8 py-4 bg-white border-2 border-black font-black uppercase text-base shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:bg-gray-50 active:translate-x-[4px] active:translate-y-[4px] active:shadow-none transition-all"
              >
                Lihat Kategori <ArrowDown size={20} />
              </a>
            </div>
            
            <div className="flex items-center gap-6 pt-6 border-t-2 border-black border-dashed">
              <div className="flex items-center gap-2 font-black uppercase text-sm">
                <ShieldCheck className="w-5 h-5 text-green-600" /> 100% Aman
              </div>
              <div className="flex items-center gap-2 font-black uppercase text-sm">
                <Zap className="w-5 h-5 text-yellow-500" /> Proses Instan
              </div>
            </div>
          </div>

          {/* Sisi Kanan: Animasi CSS Neobrutalism */}
          <div className="relative h-[400px] lg:h-[500px] w-full hidden md:flex items-center justify-center">
            {/* Background Grid tipis */}
            <div className="absolute inset-0 bg-[linear-gradient(to_right,#0000001a_1px,transparent_1px),linear-gradient(to_bottom,#0000001a_1px,transparent_1px)] bg-[size:2rem_2rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_50%,#000_70%,transparent_100%)]"></div>

            {/* Elemen 1: Kotak Utama (Tengah) */}
            <div className="absolute z-20 w-48 h-48 bg-cyan-300 border-4 border-black rounded-3xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] flex items-center justify-center animate-[bounce_3s_infinite]">
              <Monitor size={80} className="text-black" />
            </div>

            {/* Elemen 2: Kotak Kecil Kiri Atas */}
            <div className="absolute z-10 top-10 left-10 w-24 h-24 bg-yellow-300 border-4 border-black rounded-2xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] flex items-center justify-center animate-[bounce_4s_infinite_reverse]">
              <Sparkles size={40} className="text-black" />
            </div>

            {/* Elemen 3: Kotak Kecil Kanan Bawah */}
            <div className="absolute z-30 bottom-10 right-10 w-28 h-28 bg-purple-300 border-4 border-black rounded-full shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] flex items-center justify-center animate-[bounce_3.5s_infinite]">
              <CreditCard size={48} className="text-black" />
            </div>

            {/* Elemen 4: Badge Hijau */}
            <div className="absolute top-1/2 right-0 transform translate-x-1/2 -translate-y-1/2 z-10 bg-green-300 border-2 border-black px-4 py-2 font-black uppercase shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] rotate-12 animate-pulse">
              INSTAN!
            </div>
            
            {/* Elemen 5: Badge Merah */}
            <div className="absolute bottom-1/4 left-0 transform -translate-x-1/4 z-30 bg-red-400 border-2 border-black px-4 py-2 font-black uppercase shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] -rotate-12 animate-pulse">
              PREMIUM
            </div>
          </div>
        </div>
      </section>

      {/* ─── KATEGORI SECTION ─── */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16" id="kategori">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10 border-b-4 border-black border-dashed pb-6">
          <div>
            <h2 className="text-3xl font-black uppercase mb-2">Belanja Per Kategori</h2>
            <p className="font-bold text-gray-600">Temukan kebutuhan digital Anda berdasarkan kategori.</p>
          </div>
          <Link href="/products" className="flex items-center gap-2 font-black uppercase underline decoration-4 underline-offset-4 hover:text-gray-600 transition-colors">
            Semua Produk <ArrowRight size={18} />
          </Link>
        </div>
        
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {sections.map(section => (
            <Link 
              key={section.type} 
              href={`/products?category=${section.type}`}
              className={`group flex flex-col justify-between p-6 border-2 border-black rounded-xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:-translate-y-1 hover:shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] transition-all duration-200 ${section.bg}`}
            >
              <div className="mb-6 flex justify-between items-start">
                <div className="bg-white border-2 border-black p-3 rounded-lg shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                  <ProductMark type={section.type} className="w-6 h-6 text-black" />
                </div>
                <ArrowUpRight className="w-6 h-6 text-black opacity-0 group-hover:opacity-100 group-hover:translate-x-1 group-hover:-translate-y-1 transition-all" />
              </div>
              <div>
                <h3 className="text-xl font-black uppercase mb-2">{section.title}</h3>
                <p className="text-sm font-bold text-black/70">{section.detail}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* ─── PRODUK TERBARU SECTION ─── */}
      <section className="bg-white border-y-4 border-black py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <h2 className="text-3xl font-black uppercase mb-2">Produk Terbaru</h2>
              <p className="font-bold text-gray-600">Koleksi produk digital paling laris minggu ini.</p>
            </div>
            <Link href="/products" className="flex items-center gap-2 font-black uppercase underline decoration-4 underline-offset-4 hover:text-gray-600 transition-colors">
              Jelajahi Katalog <ArrowRight size={18} />
            </Link>
          </div>

          {products === null && (
             <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
               {[1, 2, 3, 4].map(i => <div key={i} className="h-80 bg-gray-100 border-2 border-black animate-pulse" />)}
             </div>
          )}
          {products?.length === 0 && <p className="font-bold text-gray-500">Katalog sedang diperbarui.</p>}
          
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {products?.map(product => (
              <Link 
                key={product.id} 
                href={`/products?q=${encodeURIComponent(product.name)}`}
                className="group flex flex-col bg-[#f4f4f0] border-2 border-black rounded-xl overflow-hidden shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:-translate-y-1 hover:shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] transition-all duration-200"
              >
                <div className="w-full aspect-[4/3] bg-white border-b-2 border-black overflow-hidden">
                  <ProductMark type={product.productType} image={product.imageUrl} className="w-full h-full object-cover" />
                </div>
                <div className="p-4 flex flex-col flex-grow">
                  <span className="text-[10px] font-black uppercase tracking-wider text-gray-500 mb-1">
                    {productLabels[product.productType] ?? "Produk"}
                  </span>
                  <h3 className="font-black text-base uppercase leading-tight line-clamp-2 mb-3 flex-grow">{product.name}</h3>
                  <p className="font-black text-lg">{currency.format(product.price)}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ─── CARA BELANJA SECTION ─── */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="mb-10 text-center">
          <h2 className="text-3xl font-black uppercase mb-2">Cara Belanja</h2>
          <p className="font-bold text-gray-600">Hanya butuh 3 langkah mudah untuk mendapatkan produk digital Anda.</p>
        </div>
        
        <div className="grid md:grid-cols-3 gap-6">
          {[
            { icon: ShoppingBag, title: "1. Pilih Produk", detail: "Masukkan produk ke keranjang dan isi data kontak di halaman checkout." },
            { icon: QrCode, title: "2. Bayar via QRIS", detail: "Pindai kode QRIS yang tersedia di halaman pembayaran Border Pay." },
            { icon: MessageCircle, title: "3. Terima Pesanan", detail: "Setelah pembayaran terverifikasi, detail pesanan dikirim via WhatsApp." },
          ].map((step, index) => (
            <div key={index} className="bg-white border-2 border-black p-8 rounded-xl shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] relative overflow-hidden group">
              <div className="absolute -top-4 -right-2 text-8xl font-black text-gray-100 group-hover:text-gray-200 transition-colors pointer-events-none select-none">
                0{index + 1}
              </div>
              <div className="relative z-10">
                <div className="w-14 h-14 bg-cyan-300 border-2 border-black flex items-center justify-center mb-6 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                  <step.icon size={28} className="text-black" strokeWidth={2.5} />
                </div>
                <h3 className="text-xl font-black uppercase mb-3">{step.title}</h3>
                <p className="font-medium text-gray-600 leading-relaxed">{step.detail}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ─── AFILIASI SECTION ─── */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="bg-black text-white border-2 border-black p-8 md:p-12 rounded-2xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] flex flex-col md:flex-row items-center justify-between gap-8 relative overflow-hidden">
          <div className="relative z-10 max-w-2xl">
            <h2 className="text-3xl font-black uppercase mb-4 text-yellow-400">Jadi Mitra iStore.com</h2>
            <p className="font-medium text-gray-300 text-lg">Bagikan link referral Anda dan dapatkan komisi menarik dari setiap pesanan yang berhasil. Tanpa modal, bisa dikerjakan di mana saja.</p>
          </div>
          <Link 
            href="/affiliate" 
            className="relative z-10 w-full md:w-auto shrink-0 flex items-center justify-center gap-2 px-8 py-4 bg-yellow-400 border-2 border-black text-black font-black uppercase shadow-[4px_4px_0px_0px_rgba(255,255,255,1)] hover:bg-yellow-500 hover:shadow-[4px_4px_0px_0px_rgba(255,255,255,0.8)] active:translate-x-[4px] active:translate-y-[4px] active:shadow-none transition-all"
          >
            Daftar Mitra <ArrowUpRight size={20} />
          </Link>
        </div>
      </section>

      {/* ─── SECTION FAQ (Lebar) ─── */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16" id="faq">
        <div className="text-center mb-10">
          <h2 className="text-3xl font-black uppercase mb-2">Pertanyaan Umum</h2>
          <p className="font-bold text-gray-600">Punya pertanyaan? Temukan jawabannya di bawah ini.</p>
        </div>
        <div className="bg-white border-4 border-black p-6 sm:p-10 rounded-2xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] w-full">
          <HelpTopics />
        </div>
      </section>

      {/* ─── SECTION SUPPORT FORM (Lebar & Panjang) ─── */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 pb-24">
        <div className="bg-cyan-300 border-4 border-black p-8 md:p-12 rounded-3xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] w-full relative overflow-hidden">
          
          <div className="absolute top-0 right-0 w-64 h-64 bg-white opacity-20 rounded-bl-full pointer-events-none" />
          
          <div className="relative z-10 mb-8 max-w-3xl">
            <h2 className="text-3xl md:text-4xl font-black uppercase mb-4">Tanya Tim iStore</h2>
            <p className="font-bold text-black/80 text-lg">
              Kirim pertanyaan, keluhan, atau laporan. Tim iStore.com bisa menghubungi kamu lewat email atau WhatsApp yang diisi.
            </p>
          </div>
          
          {/* Container Form dibikin lebar (w-full) */}
          <div className="bg-white border-2 border-black p-6 sm:p-10 rounded-xl shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] w-full relative z-10">
            <SupportForm />
          </div>
        </div>
      </section>

    </main>
  );
}