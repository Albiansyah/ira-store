"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useCart } from "@/context/CartContext";
import { accountFetch } from "@/lib/accountClient";
import { 
  ReceiptText, Search, Copy, Check, Clock, CheckCircle2, XCircle, AlertCircle, ArrowLeft, MessageSquare, RefreshCw
} from "lucide-react";

const labels: Record<string, [string, string]> = {
  pending: ["Menunggu pembayaran", "Status berubah setelah pembayaran terverifikasi."],
  paid: ["Pembayaran terverifikasi", "Pesanan sedang diproses. Cek dashboard untuk informasi pengiriman."], // Teks diubah
  completed: ["Pesanan selesai", "Informasi pesanan tersedia di halaman Pesanan Saya."], // Teks diubah
  cancelled: ["Pesanan dibatalkan", "Sertakan kode transaksi saat menghubungi bantuan jika saldo terpotong."],
  expired: ["Tagihan kedaluwarsa", "Hubungi bantuan jika pembayaran sudah dilakukan."],
  failed: ["Pembayaran gagal", "Hubungi bantuan jika saldo terpotong."],
};

// TAMBAHKAN PROP isEmbedded
export default function TransactionLookup({ initialCode = "", showForm = true, isEmbedded = false }: { initialCode?: string; showForm?: boolean; isEmbedded?: boolean }) {
  const { cart, clearCart, isCartLoading } = useCart();
  const [input, setInput] = useState(initialCode);
  const [search, setSearch] = useState({ code: initialCode, version: 0 });
  const [result, setResult] = useState<{ status?: string; error?: string; paymentUrl?: string }>({});
  const [isPolling, setIsPolling] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!search.code) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    let pollDelay = 5000;
    
    async function check() {
      setIsPolling(true);
      try {
        const response = await accountFetch("/api/payments/check", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderId: search.code }), signal: controller.signal,
        });
        const data = await response.json();
        if (controller.signal.aborted) return;
        
        if (response.ok && typeof data.status === "string") {
          setResult({ status: data.status, paymentUrl: data.paymentUrl });
          setIsPolling(false);
          if (["pending", "paid"].includes(data.status)) {
            timer = setTimeout(check, pollDelay);
            pollDelay = Math.min(pollDelay * 2, 30000);
          }
        } else {
          setResult({ error: data.error || "Status belum bisa dimuat" });
          setIsPolling(false);
          if (response.status >= 500) timer = setTimeout(check, 30000);
        }
      } catch {
        if (controller.signal.aborted) return;
        setResult({ error: "Koneksi terputus. Status akan diperiksa lagi." });
        setIsPolling(false);
        timer = setTimeout(check, 10000);
      }
    }
    void check();
    return () => { clearTimeout(timer); controller.abort(); };
  }, [search]);

  useEffect(() => {
    if (isCartLoading || !["paid", "completed"].includes(result.status ?? "")) return;
    const storageKey = "istore.checkoutAttempt";
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey) ?? "null");
      if (saved?.orderId !== search.code) return;
      const currentItems = cart.map(item => ({
        productId: item.productId, quantity: item.quantity, target_data: item.target_data || null,
      }));
      if (JSON.stringify(JSON.parse(saved.fingerprint).items) === JSON.stringify(currentItems)) clearCart();
      sessionStorage.removeItem(storageKey);
    } catch {
      // The payment status still works when browser storage is unavailable.
    }
  }, [cart, clearCart, isCartLoading, result.status, search.code]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = input.trim();
    if (!code) return;
    setResult({});
    setSearch({ code, version: search.version + 1 });
  }

  const handleCopy = () => {
    if (!search.code) return;
    navigator.clipboard.writeText(search.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const copy = result.status ? (labels[result.status] ?? ["Status sedang diproses", "Hubungi tim bantuan untuk informasi pesanan."]) : null;
  
  let statusColor = "bg-gray-200 border-black";
  let StatusIcon = Clock;
  
  if (result.status === "completed" || result.status === "paid") {
    statusColor = "bg-green-300 border-black";
    StatusIcon = CheckCircle2;
  } else if (result.status === "pending") {
    statusColor = "bg-yellow-300 border-black";
    StatusIcon = Clock;
  } else if (result.status === "cancelled" || result.status === "expired" || result.status === "failed") {
    statusColor = "bg-red-400 border-black";
    StatusIcon = XCircle;
  } else if (result.error) {
    statusColor = "bg-red-400 border-black";
    StatusIcon = AlertCircle;
  }

  // UBAH STRUKTUR PEMBUNGKUS
  return (
    <div className={isEmbedded ? "w-full" : "min-h-screen bg-[#f4f4f0] py-16 px-4 flex items-center justify-center"}>
      <section className={`w-full ${isEmbedded ? "max-w-full" : "max-w-2xl"} bg-white border-4 border-black rounded-3xl p-6 sm:p-10 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] relative overflow-hidden`}>
        
        <div className="absolute top-0 right-0 w-32 h-32 bg-cyan-100 rounded-bl-full border-b-4 border-l-4 border-black opacity-50 pointer-events-none" />

        <div className="mb-8 relative z-10">
          <div className="w-16 h-16 bg-cyan-300 border-2 border-black rounded-2xl flex items-center justify-center mb-4 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] rotate-3 hover:rotate-0 transition-transform">
            <ReceiptText size={32} className="text-black" strokeWidth={2.5} />
          </div>
          <h1 className="text-4xl font-black uppercase tracking-tight leading-[1.1] mb-2">Cek Transaksi</h1>
          <p className="font-bold text-gray-600">Masukkan kode transaksi dari halaman *checkout* untuk melihat status pembayaran dan pesanan Anda.</p>
        </div>

        {(showForm || !initialCode) && (
          <form onSubmit={submit} className="mb-8 relative z-10">
            <label htmlFor="transaction-code" className="block text-sm font-black uppercase mb-2">Kode Transaksi</label>
            <div className="flex flex-col sm:flex-row gap-3">
              <input 
                id="transaction-code" 
                className="flex-1 bg-[#f4f4f0] border-2 border-black rounded-xl px-4 py-3.5 font-bold font-mono uppercase text-lg placeholder:text-gray-400 focus:outline-none focus:ring-0 focus:shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] focus:-translate-y-0.5 focus:bg-white transition-all appearance-none" 
                required autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={64} 
                value={input} onChange={event => setInput(event.target.value)} placeholder="Contoh: ORD-123456"
              />
              <button 
                type="submit"
                className="px-8 py-3.5 bg-yellow-400 border-2 border-black rounded-xl font-black uppercase shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:bg-yellow-500 active:translate-x-[4px] active:translate-y-[4px] active:shadow-none transition-all flex items-center justify-center gap-2"
              >
                <Search size={20} strokeWidth={3} /> Cek Status
              </button>
            </div>
          </form>
        )}

        <div aria-live="polite" className="relative z-10">
          {search.code && (
            <div className="border-4 border-black rounded-2xl overflow-hidden shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]">
              <div className="bg-[#f4f4f0] p-4 flex items-center justify-between border-b-4 border-black border-dashed">
                <div>
                  <p className="text-xs font-black uppercase text-gray-500 mb-1">Kode Transaksi</p>
                  <p className="font-mono text-lg font-black break-all">{search.code}</p>
                </div>
                <button 
                  onClick={handleCopy}
                  className={`p-3 border-2 border-black rounded-xl shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] transition-all shrink-0 ml-4 ${copied ? "bg-green-300" : "bg-white hover:bg-gray-50 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"}`}
                  title="Salin kode"
                >
                  {copied ? <Check size={20} strokeWidth={3} /> : <Copy size={20} strokeWidth={2.5} />}
                </button>
              </div>

              <div className={`p-6 sm:p-8 ${statusColor}`}>
                {copy ? (
                  <div className="flex items-start gap-4">
                    <div className="bg-white p-2 border-2 border-black rounded-xl shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] shrink-0">
                       <StatusIcon size={28} strokeWidth={2.5} className={result.status === "pending" ? "animate-pulse" : ""} />
                    </div>
                    <div>
                      <h2 className="text-2xl font-black uppercase leading-tight mb-2">{copy[0]}</h2>
                      <p className="font-bold text-black/80 leading-relaxed">{copy[1]}</p>
                      
                      {isPolling && ["pending", "paid"].includes(result.status || "") && (
                        <div className="mt-4 inline-flex items-center gap-2 bg-white/50 border border-black px-3 py-1.5 rounded-lg text-xs font-black uppercase">
                          <RefreshCw size={14} className="animate-spin" /> Memperbarui status...
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-3">
                     {result.error ? <AlertCircle size={24} strokeWidth={2.5} className="shrink-0" /> : <RefreshCw size={24} className="animate-spin shrink-0" strokeWidth={2.5} />}
                     <p className="font-black uppercase text-lg">{result.error ?? "Memeriksa status..."}</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="mt-8 pt-6 border-t-4 border-black border-dashed flex flex-col sm:flex-row gap-3 relative z-10">
          {result.paymentUrl && <a className="font-bold underline" href={result.paymentUrl}>Lanjutkan Pembayaran</a>}
          {["expired", "failed"].includes(result.status ?? "") && (
            <Link href="/checkout" className="font-bold underline" onClick={() => sessionStorage.removeItem("istore.checkoutAttempt")}>
              Buat Tagihan Baru
            </Link>
          )}
          <Link 
            href={["paid", "completed"].includes(result.status ?? "") ? "/account/orders" : "/products"}
            className="flex-1 flex items-center justify-center gap-2 px-6 py-3.5 bg-white border-2 border-black font-black uppercase text-sm shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:bg-gray-50 active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all"
          >
            <ArrowLeft size={18} strokeWidth={3} /> {["paid", "completed"].includes(result.status ?? "") ? "Lihat Pesanan" : "Kembali ke Katalog"}
          </Link>
          <Link 
            href="/#tanya" 
            className="flex-1 flex items-center justify-center gap-2 px-6 py-3.5 bg-red-400 border-2 border-black font-black uppercase text-sm shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:bg-red-500 active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all"
          >
            <MessageSquare size={18} strokeWidth={2.5} /> Laporkan Masalah
          </Link>
        </div>

      </section>
    </div>
  );
}
