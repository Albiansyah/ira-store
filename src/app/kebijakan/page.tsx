import Link from "next/link";
import { ShieldCheck, MessageSquareText, RefreshCcw, AlertTriangle, ArrowRight, Shield } from "lucide-react";

export const metadata = { title: "Kebijakan dan privasi" };

export default function PolicyPage() {
  return (
    <main className="min-h-screen bg-[#f4f4f0] py-16 px-4 sm:px-6 lg:px-8">
      <article className="max-w-3xl mx-auto space-y-8">
        
        {/* ─── HEADER ─── */}
        <div className="text-center md:text-left mb-12">
          <div className="inline-flex items-center gap-2 bg-purple-300 border-2 border-black px-4 py-1.5 font-black uppercase text-sm shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] mb-6 -rotate-1">
            <Shield size={18} strokeWidth={2.5} /> Legal & Privasi
          </div>
          <h1 className="text-4xl sm:text-5xl font-black uppercase tracking-tight leading-[1.1] mb-4">
            Kebijakan & <br className="hidden sm:block" />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-black to-gray-500">Privasi Pengguna</span>
          </h1>
          <p className="font-bold text-gray-600 max-w-xl">
            Kami berkomitmen untuk melindungi data dan memberikan kenyamanan terbaik selama Anda bertransaksi di iStore.com.
          </p>
        </div>

        {/* ─── SECTION 1: DATA CHECKOUT ─── */}
        <section className="bg-white border-4 border-black p-6 sm:p-8 rounded-2xl shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]">
          <div className="flex items-center gap-4 mb-4 border-b-2 border-black border-dashed pb-4">
            <div className="w-12 h-12 bg-cyan-300 border-2 border-black rounded-xl flex items-center justify-center shrink-0 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
              <ShieldCheck size={24} className="text-black" strokeWidth={2.5} />
            </div>
            <h2 className="text-xl sm:text-2xl font-black uppercase">Data untuk Checkout</h2>
          </div>
          <p className="font-bold text-gray-700 leading-relaxed">
            Email, nomor WhatsApp, pilihan produk, dan kode transaksi digunakan untuk memproses pesanan, memverifikasi pembayaran, dan mengirim informasi produk. Proses *checkout* pembayaran diamankan melalui gateway <strong className="bg-yellow-300 px-1 border border-black">Border Pay</strong>.
          </p>
        </section>

        {/* ─── SECTION 2: PERTANYAAN & LAPORAN ─── */}
        <section className="bg-white border-4 border-black p-6 sm:p-8 rounded-2xl shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]">
          <div className="flex items-center gap-4 mb-4 border-b-2 border-black border-dashed pb-4">
            <div className="w-12 h-12 bg-yellow-300 border-2 border-black rounded-xl flex items-center justify-center shrink-0 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
              <MessageSquareText size={24} className="text-black" strokeWidth={2.5} />
            </div>
            <h2 className="text-xl sm:text-2xl font-black uppercase">Pertanyaan & Laporan</h2>
          </div>
          <p className="font-bold text-gray-700 leading-relaxed mb-4">
            Nama, email, nomor HP, dan isi laporan yang kamu kirim tersedia bagi admin untuk menindaklanjuti kendala. Kami menjaga kerahasiaan data ini.
          </p>
          
          {/* Warning Box */}
          <div className="bg-red-400 border-2 border-black p-4 rounded-xl shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] flex items-start gap-3">
            <AlertTriangle className="w-6 h-6 text-black shrink-0 mt-0.5" strokeWidth={2.5} />
            <p className="font-black text-black text-sm sm:text-base uppercase">
              PENTING: Jangan pernah menyertakan kata sandi, PIN, atau kode OTP Anda kepada siapapun, termasuk admin kami.
            </p>
          </div>
        </section>

        {/* ─── SECTION 3: KENDALA & REFUND ─── */}
        <section className="bg-white border-4 border-black p-6 sm:p-8 rounded-2xl shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]">
          <div className="flex items-center gap-4 mb-4 border-b-2 border-black border-dashed pb-4">
            <div className="w-12 h-12 bg-green-300 border-2 border-black rounded-xl flex items-center justify-center shrink-0 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
              <RefreshCcw size={24} className="text-black" strokeWidth={2.5} />
            </div>
            <h2 className="text-xl sm:text-2xl font-black uppercase">Kendala Pesanan / Refund</h2>
          </div>
          <p className="font-bold text-gray-700 leading-relaxed mb-6">
            Jika pesanan Anda mengalami kendala atau Anda ingin mengajukan pengembalian dana (*refund*), sertakan <strong className="bg-cyan-200 px-1 border border-black">kode transaksi</strong> dan keterangan kendala melalui form bantuan. Tim kami akan segera memeriksa rincian pembayaran dan produk Anda.
          </p>
          
          <Link 
            href="/#tanya" 
            className="inline-flex items-center gap-2 px-6 py-3.5 bg-yellow-400 border-2 border-black font-black uppercase text-sm shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:bg-yellow-500 active:translate-x-[4px] active:translate-y-[4px] active:shadow-none transition-all w-full sm:w-auto justify-center"
          >
            Hubungi Tim Support <ArrowRight size={18} strokeWidth={3} />
          </Link>
        </section>

        {/* Footer Note */}
        <div className="text-center pt-8 border-t-4 border-black border-dashed">
          <p className="font-bold text-gray-500 text-sm">
            Terakhir diperbarui: {new Date().toLocaleDateString("id-ID", { month: "long", year: "numeric" })}
          </p>
        </div>

      </article>
    </main>
  );
}