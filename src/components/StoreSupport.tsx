"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import HelpTopics from "@/components/HelpTopics";
import { ArrowUpRight, MessageCircle, X, Send, AlertCircle, CheckCircle2, ShieldQuestion } from "lucide-react";
import { whatsappUrl } from "@/lib/storeInfo";

// ────────────────────────────────────────────────────────
// 1. KOMPONEN FORM BANTUAN (Untuk di halaman utama / FAQ)
// ────────────────────────────────────────────────────────
export function SupportForm() {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState("");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const element = event.currentTarget;
    setBusy(true);
    setError("");
    setResult("");
    try {
      const response = await fetch("/api/support/reports", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(new FormData(element))),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setResult(data.id);
      element.reset();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Laporan gagal dikirim");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id="tanya" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
      <div className="grid gap-12 lg:grid-cols-2 items-start">
        
        {/* Sisi Kiri: Info */}
        <div className="space-y-6">
          <h2 className="text-4xl sm:text-5xl font-black uppercase leading-[1.1]">
            Tanya Tim <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-black to-gray-500">iStore.com</span>
          </h2>
          <p className="font-bold text-gray-600 text-lg leading-relaxed max-w-md">
            Mengalami kendala pesanan, pembayaran, atau ingin bertanya? Kirim pesan Anda melalui form ini. Tim kami akan segera menghubungi Anda kembali.
          </p>
          
          <div className="p-6 bg-green-300 border-4 border-black rounded-2xl shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] max-w-sm">
            <h3 className="font-black uppercase mb-2 flex items-center gap-2">
              <MessageCircle size={20} /> Butuh Respon Cepat?
            </h3>
            <p className="text-sm font-bold text-black/80 mb-4">Hubungi admin kami langsung via WhatsApp.</p>
            <a 
              href={whatsappUrl} 
              target="_blank" 
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-3 bg-white border-2 border-black font-black uppercase text-sm shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:bg-gray-50 active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all"
            >
              Buka WhatsApp <ArrowUpRight size={18} strokeWidth={3} />
            </a>
          </div>
        </div>

        {/* Sisi Kanan: Form */}
        <form onSubmit={submit} className="bg-cyan-300 border-4 border-black p-6 sm:p-8 rounded-3xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] space-y-5">
          
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-black uppercase mb-2">Nama Lengkap</label>
              <input 
                name="name" 
                autoComplete="name" 
                minLength={2} 
                maxLength={100} 
                required 
                placeholder="Nama kamu"
                className="w-full bg-white border-2 border-black rounded-xl px-4 py-3 font-bold placeholder:text-gray-400 focus:outline-none focus:ring-0 focus:shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] focus:-translate-y-0.5 transition-all appearance-none"
              />
            </div>
            <div>
              <label className="block text-sm font-black uppercase mb-2">Alamat Email</label>
              <input 
                name="email" 
                type="email" 
                autoComplete="email" 
                maxLength={200} 
                required 
                placeholder="email@contoh.com"
                className="w-full bg-white border-2 border-black rounded-xl px-4 py-3 font-bold placeholder:text-gray-400 focus:outline-none focus:ring-0 focus:shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] focus:-translate-y-0.5 transition-all appearance-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-black uppercase mb-2">Nomor HP / WhatsApp</label>
            <input 
              name="phone" 
              type="tel" 
              autoComplete="tel" 
              maxLength={24} 
              required 
              placeholder="08123456789"
              className="w-full bg-white border-2 border-black rounded-xl px-4 py-3 font-bold placeholder:text-gray-400 focus:outline-none focus:ring-0 focus:shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] focus:-translate-y-0.5 transition-all appearance-none"
            />
          </div>

          <div>
            <label className="block text-sm font-black uppercase mb-2">Alasan Laporan / Pesan</label>
            <textarea 
              name="reason" 
              rows={4} 
              placeholder="Ceritakan kendalanya secara detail. Sertakan kode transaksi jika ada." 
              minLength={10} 
              maxLength={2000} 
              required 
              className="w-full bg-white border-2 border-black rounded-xl px-4 py-3 font-bold placeholder:text-gray-400 focus:outline-none focus:ring-0 focus:shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] focus:-translate-y-0.5 transition-all appearance-none resize-none"
            />
          </div>

          {/* Honeypot field (Tetap tersembunyi) */}
          <div hidden>
            <label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
          </div>

          <div className="text-xs font-bold text-black/60 flex items-start gap-2">
            <ShieldQuestion size={16} className="shrink-0 mt-0.5" />
            <p>Data kontak Anda hanya digunakan untuk menindaklanjuti laporan ini sesuai <Link href="/kebijakan" className="underline hover:text-black">Kebijakan Privasi</Link>.</p>
          </div>

          <button 
            type="submit"
            disabled={busy}
            className="w-full flex items-center justify-center gap-2 py-4 bg-yellow-400 border-2 border-black rounded-xl font-black uppercase text-lg shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:bg-yellow-500 active:translate-x-[4px] active:translate-y-[4px] active:shadow-none transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {busy ? (
              <><div className="w-5 h-5 border-4 border-black border-t-transparent rounded-full animate-spin" /> Mengirim...</>
            ) : (
              <><Send size={20} strokeWidth={2.5} /> Kirim Laporan</>
            )}
          </button>

          {/* Feedback Alerts */}
          {error && (
            <div className="p-4 bg-red-400 border-2 border-black rounded-xl shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] flex items-start gap-3">
              <AlertCircle className="w-5 h-5 shrink-0 text-black mt-0.5" strokeWidth={2.5} />
              <p className="font-bold text-sm text-black leading-tight">{error}</p>
            </div>
          )}
          
          {result && (
            <div className="p-4 bg-green-300 border-2 border-black rounded-xl shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 shrink-0 text-black mt-0.5" strokeWidth={2.5} />
              <div>
                <p className="font-black text-black uppercase text-sm">Laporan Berhasil Dikirim!</p>
                <p className="font-bold text-black text-sm mt-1">Kode laporan: <strong className="bg-white px-1 border border-black break-all">{result}</strong></p>
              </div>
            </div>
          )}
        </form>

      </div>
    </section>
  );
}

// ────────────────────────────────────────────────────────
// 2. KOMPONEN BUBBLE BANTUAN (Mengapung di pojok kanan bawah)
// ────────────────────────────────────────────────────────
export function SupportBubble() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  
  useEffect(() => { if (open) close.current?.focus(); }, [open]);

  function dismiss() { setOpen(false); trigger.current?.focus(); }

  if (path.startsWith("/admin")) return null;

  return (
    <div 
      className="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-4"
      onKeyDown={event => { if (event.key === "Escape" && open) dismiss(); }}
    >
      {open && (
        <div 
          id="chat-help" 
          role="region" 
          aria-label="Asisten bantuan otomatis" 
          className="bg-white border-4 border-black rounded-3xl w-[calc(100vw-3rem)] sm:w-96 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] overflow-hidden animate-in slide-in-from-bottom-4 duration-200"
        >
          {/* Header Bubble */}
          <div className="flex items-center justify-between p-4 bg-black text-white border-b-4 border-black">
            <div className="flex items-center gap-2">
              <MessageCircle size={20} className="text-yellow-400" />
              <h2 className="font-black uppercase tracking-wide text-sm">Asisten Bantuan</h2>
            </div>
            <button 
              ref={close} 
              type="button" 
              onClick={dismiss} 
              className="p-1.5 bg-white text-black border-2 border-black rounded-lg hover:bg-gray-200 active:translate-y-0.5 transition-colors focus:outline-none focus:ring-0"
              aria-label="Tutup bantuan"
            >
              <X size={18} strokeWidth={3} />
            </button>
          </div>
          
          {/* Body Bubble */}
          <div className="p-5 max-h-[60vh] overflow-y-auto">
            <HelpTopics searchable onNavigate={dismiss} />
            
            <div className="mt-6 pt-4 border-t-2 border-black border-dashed flex flex-col gap-3">
              <Link 
                href="/status" 
                onClick={dismiss} 
                className="w-full flex items-center justify-between px-4 py-3 bg-cyan-100 hover:bg-cyan-200 border-2 border-black font-black uppercase text-xs shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] transition-all"
              >
                Cek Status Transaksi <ArrowUpRight size={14} strokeWidth={3} />
              </Link>
              <Link 
                href="/#tanya" 
                onClick={dismiss} 
                className="w-full flex items-center justify-between px-4 py-3 bg-yellow-100 hover:bg-yellow-200 border-2 border-black font-black uppercase text-xs shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] transition-all"
              >
                Kirim Laporan Baru <ArrowUpRight size={14} strokeWidth={3} />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Trigger Button Bubble */}
      <button 
        ref={trigger} 
        type="button" 
        aria-expanded={open} 
        aria-controls={open ? "chat-help" : undefined} 
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 px-6 py-4 bg-yellow-400 border-4 border-black rounded-full font-black uppercase tracking-wider shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:bg-yellow-500 active:translate-x-[4px] active:translate-y-[4px] active:shadow-none transition-all group"
      >
        <MessageCircle size={24} strokeWidth={2.5} className="group-hover:rotate-12 transition-transform" /> 
        Bantuan
      </button>
    </div>
  );
}