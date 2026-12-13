"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";
import { accountFetch } from "@/lib/accountClient";
import {
  Copy, Wallet, ArrowRightLeft, CheckCircle, AlertCircle,
  TrendingUp, ShoppingBag, Clock, X, Loader2, Users, ArrowRight
} from "lucide-react";
import { ToastContainer, useToast } from "@/components/ui/Toast";

interface AffiliateData {
  id: string;
  name: string;
  email: string;
  referral_code: string;
  balance: number;
  total_earned: number;
  total_orders: number;
  status: string;
}

interface Withdrawal {
  id: string;
  amount: number;
  bank_details: string;
  status: "pending" | "processed" | "rejected";
  created_at: string;
}

type AppState = "loading" | "auth" | "dashboard";

const formatRupiah = (amount: number) =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 0 }).format(amount);

const formatDate = (dateStr: string) =>
  new Date(dateStr).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });

const maskBankDetails = (details: string) =>
  details.replace(/\d{4,}/g, (match) => match.slice(0, 2) + "*".repeat(match.length - 4) + match.slice(-2));

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    active: "bg-lime-300 border-black text-black",
    suspended: "bg-red-400 border-black text-black",
    pending: "bg-yellow-300 border-black text-black",
    processed: "bg-cyan-300 border-black text-black",
    rejected: "bg-red-400 border-black text-black",
  };
  const labels: Record<string, string> = {
    active: "Aktif", suspended: "Ditangguhkan", pending: "Diproses", processed: "Cair", rejected: "Ditolak",
  };
  return (
    <span className={`text-[10px] px-2 py-0.5 border-2 font-black uppercase tracking-wider shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] ${map[status] ?? "bg-gray-200 border-black text-black"}`}>
      {labels[status] ?? status}
    </span>
  );
}

export default function AffiliateDashboardPage() {
  const { toasts, addToast, removeToast } = useToast();
  const [appState, setAppState] = useState<AppState>("loading");
  const [affiliate, setAffiliate] = useState<AffiliateData | null>(null);
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([]);
  const [sessionEmail, setSessionEmail] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [showWithdrawModal, setShowWithdrawModal] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [bankDetails, setBankDetails] = useState("");
  const [withdrawLoading, setWithdrawLoading] = useState(false);
  const [withdrawError, setWithdrawError] = useState<string | null>(null);

  const fetchFreshData = useCallback(async (signal?: AbortSignal) => {
    try {
      const res = await accountFetch("/api/affiliates/me", { signal });
      const data = await res.json();
      if (signal?.aborted) return;
      if (!res.ok) {
        setAffiliate(null);
        setAppState("auth");
        if (res.status !== 404 && res.status !== 401) setFormError(data.error);
        return;
      }
      setAffiliate(data.affiliate);
      setWithdrawals(data.withdrawals ?? []);
      setAppState("dashboard");
    } catch {
      if (signal?.aborted) return;
      setFormError("Data mitra belum bisa dimuat");
      setAppState("auth");
    }
  }, []);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const email = session?.user.email ?? null;
      setSessionEmail(email);
      if (!email) {
        setAffiliate(null); setWithdrawals([]); setAppState("auth");
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!sessionEmail) return;
    const controller = new AbortController();
    void fetchFreshData(controller.signal);
    return () => controller.abort();
  }, [sessionEmail, fetchFreshData]);

  const handleAuth = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormLoading(true); setFormError(null);
    try {
      const res = await accountFetch("/api/affiliates/auth", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "register", name, whatsapp }),
      });
      const data = await res.json();
      if (!res.ok) { setFormError(data.error ?? "Pendaftaran belum tersimpan"); return; }
      await fetchFreshData();
      addToast("Akun mitra aktif", "success");
    } catch {
      setFormError("Belum bisa terhubung ke server");
    } finally {
      setFormLoading(false);
    }
  };

  const copyToClipboard = () => {
    if (!affiliate) return;
    const link = `${window.location.origin}/?ref=${encodeURIComponent(affiliate.referral_code)}`;
    navigator.clipboard.writeText(link).then(() => {
      setCopied(true); addToast("Link referral berhasil disalin!", "success");
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!affiliate) return;
    setWithdrawError(null);
    const parsedAmount = parseInt(withdrawAmount, 10);

    if (isNaN(parsedAmount) || parsedAmount < 50_000) { setWithdrawError("Minimal penarikan adalah Rp 50.000."); return; }
    if (parsedAmount > affiliate.balance) { setWithdrawError("Nominal melebihi saldo yang tersedia."); return; }

    setWithdrawLoading(true);
    try {
      const res = await accountFetch("/api/affiliates/withdraw", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: withdrawAmount, bankDetails }),
      });
      const data = await res.json();

      if (!res.ok || !data.success) { setWithdrawError(data.error ?? "Gagal melakukan penarikan."); return; }

      setAffiliate((prev) => prev ? { ...prev, balance: data.newBalance } : prev);
      setWithdrawals((prev) => [{ id: data.withdrawalId, amount: parsedAmount, bank_details: bankDetails, status: "pending", created_at: new Date().toISOString() }, ...prev]);
      setShowWithdrawModal(false); setWithdrawAmount(""); setBankDetails("");
      addToast("Permintaan penarikan berhasil dikirim!", "success");
    } catch {
      setWithdrawError("Terjadi kesalahan koneksi. Coba lagi.");
    } finally {
      setWithdrawLoading(false);
    }
  };

  if (appState === "loading") return <div className="animate-pulse font-black text-xl">Memuat data mitra...</div>;

  if (appState === "dashboard" && affiliate) {
    const referralLink = `${window.location.origin}/?ref=${encodeURIComponent(affiliate.referral_code)}`;

    return (
      <div className="space-y-6">
        <ToastContainer toasts={toasts} onRemove={removeToast} />
        
        {/* Header Info */}
        <div className="bg-white border-4 border-black p-6 rounded-2xl shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-cyan-300 border-2 border-black flex items-center justify-center text-xl font-black shrink-0 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
              {affiliate.name.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-black uppercase tracking-tight">{affiliate.name}</h1>
                <StatusBadge status={affiliate.status} />
              </div>
              <p className="text-sm font-bold text-gray-500 mt-1">{affiliate.email}</p>
            </div>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div className="bg-yellow-400 border-4 border-black p-6 rounded-2xl shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] relative overflow-hidden">
            <div className="flex items-center gap-2 text-black/70 mb-3">
              <Wallet className="w-5 h-5" strokeWidth={2.5} />
              <span className="text-xs font-black uppercase tracking-wider">Saldo Aktif</span>
            </div>
            <p className="text-3xl font-black text-black mb-6">{formatRupiah(affiliate.balance)}</p>
            <button
              onClick={() => { setWithdrawError(null); setShowWithdrawModal(true); }}
              disabled={affiliate.balance < 50_000}
              className="w-full py-3 bg-white border-2 border-black text-black disabled:bg-gray-200 disabled:text-gray-500 rounded-xl font-black text-sm uppercase shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:bg-gray-50 transition-all flex items-center justify-center gap-2"
            >
              <ArrowRightLeft className="w-4 h-4" strokeWidth={3} />
              {affiliate.balance < 50_000 ? `Min. ${formatRupiah(50_000)}` : "Tarik Saldo"}
            </button>
          </div>

          <div className="bg-white border-4 border-black p-6 rounded-2xl shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]">
            <div className="flex items-center gap-2 text-gray-500 mb-2">
              <TrendingUp className="w-5 h-5" strokeWidth={2.5} />
              <span className="text-xs font-black uppercase">Total Komisi</span>
            </div>
            <p className="text-3xl font-black text-black">{formatRupiah(affiliate.total_earned)}</p>
          </div>

          <div className="bg-white border-4 border-black p-6 rounded-2xl shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]">
            <div className="flex items-center gap-2 text-gray-500 mb-2">
              <ShoppingBag className="w-5 h-5" strokeWidth={2.5} />
              <span className="text-xs font-black uppercase">Konversi</span>
            </div>
            <p className="text-3xl font-black text-black">{affiliate.total_orders} <span className="text-base text-gray-500">Order</span></p>
          </div>
        </div>

        {/* Link Referral */}
        <div className="bg-white border-4 border-black p-6 rounded-2xl shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]">
          <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2 mb-2">
            <h3 className="text-lg font-black uppercase">Link Referral Kamu</h3>
            <span className="text-xs bg-purple-300 border-2 border-black px-3 py-1 font-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">KOMISI 10%</span>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 mb-6">
            <div className="flex-1 p-3.5 bg-[#f4f4f0] border-2 border-black rounded-xl">
              <code className="text-sm font-bold text-black overflow-x-auto whitespace-nowrap block">{referralLink}</code>
            </div>
            <button onClick={copyToClipboard} className={`px-6 py-3.5 border-2 border-black rounded-xl font-black uppercase text-sm shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] flex items-center justify-center gap-2 shrink-0 ${copied ? "bg-green-300 text-black" : "bg-cyan-300 hover:bg-cyan-400 text-black"}`}>
              {copied ? <CheckCircle className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
              {copied ? "Tersalin!" : "Salin Link"}
            </button>
          </div>
        </div>

        {/* Riwayat Penarikan */}
        <div className="bg-white border-4 border-black rounded-2xl shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] overflow-hidden">
          <div className="px-6 py-5 border-b-4 border-black bg-gray-50 flex items-center gap-2">
            <Clock className="w-5 h-5 text-black" strokeWidth={2.5} />
            <h3 className="text-lg font-black uppercase">Riwayat Penarikan</h3>
          </div>
          {withdrawals.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <ArrowRightLeft className="w-12 h-12 text-gray-300 mx-auto mb-4" strokeWidth={2} />
              <p className="text-lg font-black uppercase text-gray-500 mb-1">Belum ada riwayat</p>
            </div>
          ) : (
            <ul className="divide-y-4 divide-black">
              {withdrawals.map((w) => (
                <li key={w.id} className="flex flex-col sm:flex-row sm:items-center justify-between p-6 hover:bg-gray-50 transition-colors gap-4">
                  <div>
                    <p className="text-xl font-black">{formatRupiah(w.amount)}</p>
                    <p className="text-xs font-bold text-gray-500 mt-1 bg-gray-100 inline-block px-2 py-1 border border-gray-300 rounded-md">
                      {maskBankDetails(w.bank_details)} · {formatDate(w.created_at)}
                    </p>
                  </div>
                  <StatusBadge status={w.status} />
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Modal Withdraw */}
        {showWithdrawModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white border-4 border-black rounded-3xl w-full max-w-md shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] overflow-hidden">
              <div className="flex items-center justify-between px-6 py-5 border-b-4 border-black bg-cyan-300">
                <div>
                  <h2 className="text-xl font-black uppercase">Tarik Saldo</h2>
                  <p className="text-xs font-bold text-black/70 mt-1">Tersedia: <span className="bg-white px-1 border border-black">{formatRupiah(affiliate.balance)}</span></p>
                </div>
                <button onClick={() => setShowWithdrawModal(false)} className="p-1.5 bg-white border-2 border-black rounded-lg hover:bg-gray-100"><X className="w-5 h-5" strokeWidth={3} /></button>
              </div>
              <form onSubmit={handleWithdraw} className="p-6 space-y-5">
                <div>
                  <label className="block text-sm font-black uppercase mb-2">Nominal Penarikan (Rp)</label>
                  <input type="number" required min={50000} max={affiliate.balance} step={1000} value={withdrawAmount} onChange={(e) => { setWithdrawAmount(e.target.value); setWithdrawError(null); }} className="w-full bg-[#f4f4f0] border-2 border-black rounded-xl px-4 py-3 font-bold focus:outline-none focus:bg-white transition-all placeholder:text-gray-400" placeholder="Contoh: 100000" />
                </div>
                <div>
                  <label className="block text-sm font-black uppercase mb-2">Rekening / E-Wallet Tujuan</label>
                  <textarea required value={bankDetails} onChange={(e) => { setBankDetails(e.target.value); setWithdrawError(null); }} className="w-full bg-[#f4f4f0] border-2 border-black rounded-xl px-4 py-3 font-bold focus:outline-none focus:bg-white transition-all resize-none placeholder:text-gray-400" placeholder={`BCA - 1234567890 - A/N Budi`} rows={3} />
                </div>
                {withdrawError && (<div className="flex items-center gap-2.5 p-3 bg-red-400 border-2 border-black rounded-xl shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"><AlertCircle className="w-5 h-5 text-black shrink-0" strokeWidth={2.5} /><p className="text-xs font-black uppercase">{withdrawError}</p></div>)}
                <div className="flex gap-3 pt-2">
                  <button type="button" onClick={() => setShowWithdrawModal(false)} className="flex-1 py-3 bg-white border-2 border-black rounded-xl font-black text-sm shadow-[3px_3px_0px_0px_rgba(0,0,0,1)]">Batal</button>
                  <button type="submit" disabled={withdrawLoading || !withdrawAmount || !bankDetails} className="flex-1 py-3 bg-green-400 border-2 border-black rounded-xl font-black text-sm shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] flex items-center justify-center gap-2">
                    {withdrawLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : "Kirim"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  // AUTH STATE (Jika belum daftar affiliate)
  return (
    <div className="bg-white border-4 border-black p-8 sm:p-10 rounded-3xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] max-w-md mx-auto mt-10">
      <div className="text-center mb-8">
        <div className="w-20 h-20 bg-purple-300 border-4 border-black rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
          <Users size={36} className="text-black" strokeWidth={2.5} />
        </div>
        <h1 className="text-3xl font-black uppercase tracking-tight mb-3">Program Mitra</h1>
        <p className="font-bold text-gray-600 text-sm">Bagikan tautan referral, pantau komisi, dan ajukan penarikan dana.</p>
      </div>
      {formError && (<div className="mb-6 p-4 bg-red-400 border-2 border-black rounded-xl shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] flex items-start gap-2"><AlertCircle className="w-5 h-5 shrink-0" strokeWidth={2.5} /><p className="font-bold text-sm">{formError}</p></div>)}
      <form onSubmit={handleAuth} className="space-y-5">
        <div className="bg-cyan-100 border-2 border-black p-3 rounded-lg text-center"><p className="text-xs font-bold text-gray-500 uppercase">Login sebagai</p><p className="font-black text-black break-all">{sessionEmail}</p></div>
        <div><label className="block text-sm font-black uppercase mb-2">Nama Lengkap</label><input required value={name} onChange={e => setName(e.target.value)} className="w-full border-2 border-black rounded-xl px-4 py-3 font-bold focus:bg-white" placeholder="Sesuai rekening" /></div>
        <div><label className="block text-sm font-black uppercase mb-2">Nomor WhatsApp</label><input type="tel" required value={whatsapp} onChange={e => setWhatsapp(e.target.value)} className="w-full border-2 border-black rounded-xl px-4 py-3 font-bold focus:bg-white" placeholder="0812..." /></div>
        <button disabled={formLoading} className="w-full py-4 bg-yellow-400 border-2 border-black font-black uppercase text-lg rounded-xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] flex items-center justify-center gap-2">{formLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : "Daftar Jadi Mitra"}</button>
      </form>
    </div>
  );
}