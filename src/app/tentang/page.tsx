import Link from "next/link";
import { ShoppingCart, Handshake, ShieldCheck, Zap, ArrowRight, Store } from "lucide-react";

export const metadata = { title: "Tentang iStore.com" };

export default function AboutPage() {
  return (
    <main className="min-h-screen bg-[#f4f4f0] py-16 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-12">
        
        {/* ─── HERO SECTION ─── */}
        <section className="text-center md:text-left">
          <div className="inline-flex items-center gap-2 bg-cyan-300 border-2 border-black px-4 py-1.5 font-black uppercase text-sm shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] mb-6 -rotate-1">
            <Store size={18} strokeWidth={2.5} /> Profil Perusahaan
          </div>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black uppercase tracking-tight leading-[1.1] mb-6">
            Tentang <br className="hidden sm:block" />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-black to-gray-500">iStore.com</span>
          </h1>
          <p className="text-lg md:text-xl font-bold text-gray-700 max-w-3xl leading-relaxed">
            iStore.com menyediakan produk digital untuk kerja dan belajar. Mulai dari akun email, e-book, template, pulsa, hingga produk dan langganan AI, semua tersedia dalam satu platform yang cepat dan aman.
          </p>
        </section>

        {/* ─── GRID SECTION (2 KOLOM) ─── */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          
          {/* Card 1: Belanja & Pembayaran */}
          <section className="bg-cyan-300 border-4 border-black p-8 rounded-2xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] flex flex-col h-full group">
            <div className="w-16 h-16 bg-white border-4 border-black rounded-2xl flex items-center justify-center mb-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] group-hover:-translate-y-1 transition-transform">
              <ShoppingCart size={32} className="text-black" strokeWidth={2.5} />
            </div>
            <h2 className="text-2xl font-black uppercase mb-3">Belanja & Pembayaran</h2>
            <p className="font-bold text-black/80 leading-relaxed mb-8 flex-grow">
              Pilih produk yang kamu butuhkan, lakukan pembayaran dengan aman melalui Border Pay, dan pantau status pesananmu secara *real-time* menggunakan kode transaksi.
            </p>
            <Link 
              href="/status" 
              className="w-full flex items-center justify-between px-6 py-4 bg-white border-2 border-black font-black uppercase text-sm shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:bg-gray-50 active:translate-x-[4px] active:translate-y-[4px] active:shadow-none transition-all mt-auto"
            >
              Cek Transaksi <ArrowRight size={18} strokeWidth={3} />
            </Link>
          </section>

          {/* Card 2: Program Mitra */}
          <section className="bg-yellow-400 border-4 border-black p-8 rounded-2xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] flex flex-col h-full group">
            <div className="w-16 h-16 bg-white border-4 border-black rounded-2xl flex items-center justify-center mb-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] group-hover:-translate-y-1 transition-transform">
              <Handshake size={32} className="text-black" strokeWidth={2.5} />
            </div>
            <h2 className="text-2xl font-black uppercase mb-3">Program Mitra</h2>
            <p className="font-bold text-black/80 leading-relaxed mb-8 flex-grow">
              Bagikan tautan referral kamu ke teman atau komunitas. Dapatkan komisi menarik dari setiap pesanan yang berhasil dan memenuhi ketentuan program.
            </p>
            <Link 
              href="/affiliate" 
              className="w-full flex items-center justify-between px-6 py-4 bg-white border-2 border-black font-black uppercase text-sm shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:bg-gray-50 active:translate-x-[4px] active:translate-y-[4px] active:shadow-none transition-all mt-auto"
            >
              Lihat Program Mitra <ArrowRight size={18} strokeWidth={3} />
            </Link>
          </section>

        </div>

        {/* ─── TRUST SECTION (Baru) ─── */}
        <section className="bg-white border-4 border-black p-8 rounded-2xl shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]">
          <h2 className="text-center text-2xl font-black uppercase mb-8">Kenapa Memilih iStore?</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 text-center">
            <div className="flex flex-col items-center">
              <div className="w-14 h-14 bg-green-300 border-2 border-black rounded-full flex items-center justify-center mb-4 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                <ShieldCheck size={24} className="text-black" strokeWidth={2.5} />
              </div>
              <h3 className="font-black uppercase mb-1">100% Aman</h3>
              <p className="text-sm font-bold text-gray-500">Transaksi terenkripsi dan diproses oleh *gateway* terpercaya.</p>
            </div>
            <div className="flex flex-col items-center">
              <div className="w-14 h-14 bg-yellow-300 border-2 border-black rounded-full flex items-center justify-center mb-4 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                <Zap size={24} className="text-black" strokeWidth={2.5} />
              </div>
              <h3 className="font-black uppercase mb-1">Proses Instan</h3>
              <p className="text-sm font-bold text-gray-500">Produk digital langsung dikirim setelah pembayaran sukses.</p>
            </div>
            <div className="flex flex-col items-center">
              <div className="w-14 h-14 bg-purple-300 border-2 border-black rounded-full flex items-center justify-center mb-4 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                <Handshake size={24} className="text-black" strokeWidth={2.5} />
              </div>
              <h3 className="font-black uppercase mb-1">Dukungan 24/7</h3>
              <p className="text-sm font-bold text-gray-500">Tim CS kami siap membantu kendala pesananmu kapan saja.</p>
            </div>
          </div>
        </section>

        {/* ─── CTA SECTION ─── */}
        <section className="bg-black text-white border-4 border-black p-8 md:p-12 rounded-3xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] text-center relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-cyan-400 rounded-bl-full border-b-4 border-l-4 border-black opacity-30 pointer-events-none" />
          <div className="relative z-10 max-w-2xl mx-auto">
            <h2 className="text-3xl md:text-4xl font-black uppercase mb-4">Siap Mulai Belanja?</h2>
            <p className="font-bold text-gray-300 mb-8 text-lg">Jelajahi ratusan produk digital berkualitas dan tingkatkan produktivitasmu sekarang.</p>
            <Link 
              href="/products" 
              className="inline-flex items-center gap-2 px-8 py-4 bg-yellow-400 border-2 border-black text-black font-black uppercase text-lg shadow-[4px_4px_0px_0px_rgba(255,255,255,1)] hover:bg-yellow-500 hover:shadow-[4px_4px_0px_0px_rgba(255,255,255,0.8)] active:translate-x-[4px] active:translate-y-[4px] active:shadow-none transition-all"
            >
              Buka Katalog <ArrowRight size={20} strokeWidth={3} />
            </Link>
          </div>
        </section>

      </div>
    </main>
  );
}