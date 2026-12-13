"use client";

import { FormEvent, useEffect, useState, useRef } from "react";
import { defaultBanner, reportLabels, type ReportStatus, type StoreBanner } from "@/lib/storeInfo";
import { RefreshCw, CheckCircle2, AlertCircle, MessageSquare, Megaphone, Save, ChevronLeft, ChevronRight, ChevronDown, Check } from "lucide-react";

// ────────────────────────────────────────────────────────
// 1. SYNCPANEL
// ────────────────────────────────────────────────────────
export function SyncPanel() {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [doneAt, setDoneAt] = useState<Date | null>(null);

  async function sync() {
    setBusy(true);
    setStatus("");
    try {
      const response = await fetch("/api/products/sync-digiflazz", { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setDoneAt(new Date());
      setStatus(data.message);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Sinkronisasi gagal");
    } finally { setBusy(false); }
  }

  return (
    <div className="bg-white border-4 border-black rounded-2xl p-6 sm:p-8 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] w-full">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-12 h-12 bg-cyan-300 border-2 border-black rounded-xl flex items-center justify-center shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
          <RefreshCw size={24} strokeWidth={2.5} className={busy ? "animate-spin text-black" : "text-black"} />
        </div>
        <div>
          <h2 className="text-2xl font-black uppercase">Sinkronisasi Digiflazz</h2>
          <p className="text-sm font-bold text-gray-500 mt-1">Tarik harga dan ketersediaan layanan PPOB dari penyedia.</p>
        </div>
      </div>

      <button 
        type="button" 
        disabled={busy} 
        onClick={sync}
        className="mt-4 px-6 py-3 bg-yellow-400 border-2 border-black rounded-xl font-black uppercase text-sm shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:bg-yellow-500 active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
      >
        {busy ? "Menyinkronkan..." : "Sinkronkan Katalog PPOB"}
      </button>

      {status && (
        <div className={`mt-6 p-4 border-2 border-black rounded-xl shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] flex items-start gap-3 ${status.toLowerCase().includes("gagal") ? "bg-red-400" : "bg-green-300"}`}>
          {status.toLowerCase().includes("gagal") ? <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-black" strokeWidth={2.5} /> : <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-black" strokeWidth={2.5} />}
          <div>
            <p className="font-black uppercase text-sm text-black">{status}</p>
            {doneAt && <p className="text-xs font-bold text-black/60 mt-1">Sesi ini: {doneAt.toLocaleString("id-ID")}</p>}
          </div>
        </div>
      )}
    </div>
  );
}

// ────────────────────────────────────────────────────────
// 2. REPORTSPANEL
// ────────────────────────────────────────────────────────
type Report = { id: string; name: string; email: string; phone: string; reason: string; status: ReportStatus; created_at: string };

export function ReportsPanel() {
  const [rows, setRows] = useState<Report[]>([]);
  const [page, setPage] = useState(0);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/admin/reports?page=${page}`, { signal: controller.signal })
      .then(async response => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        setRows(data.rows); setMore(data.more);
      })
      .catch(error => { if (!controller.signal.aborted) setStatus(error.message); });
    return () => controller.abort();
  }, [page, revision]);

  async function update(id: string, next: ReportStatus) {
    setBusy(true);
    setStatus("");
    try {
      const response = await fetch("/api/admin/reports", {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, status: next }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setRows(current => current.map(row => row.id === id ? data : row));
      setStatus("Status laporan tersimpan");
    } catch (error) { setStatus(error instanceof Error ? error.message : "Status laporan belum tersimpan"); }
    finally { setBusy(false); }
  }

  return (
    <div className="bg-white border-4 border-black rounded-2xl shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] overflow-hidden w-full">
      <div className="p-6 sm:p-8 border-b-4 border-black bg-gray-50 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <MessageSquare size={28} strokeWidth={2.5} className="text-black" />
          <h2 className="text-2xl font-black uppercase">Laporan Pelanggan</h2>
        </div>
        <button 
          type="button" 
          onClick={() => { setStatus(""); setRevision(revision + 1); }}
          className="px-5 py-2.5 bg-white border-2 border-black rounded-xl font-black uppercase text-xs shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:bg-gray-100 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all flex items-center gap-2"
        >
          <RefreshCw size={16} strokeWidth={3} /> Muat Ulang
        </button>
      </div>

      <div className="p-6 sm:p-8">
        {status && (
          <div className={`mb-6 p-4 border-2 border-black rounded-xl shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] flex items-center gap-3 ${status.toLowerCase().includes("belum") || status.toLowerCase().includes("gagal") ? "bg-red-400" : "bg-green-300"}`}>
            <AlertCircle size={20} strokeWidth={2.5} />
            <p className="font-black uppercase text-sm">{status}</p>
          </div>
        )}

        {!rows.length && !status && (
          <div className="text-center py-12 border-2 border-black border-dashed rounded-2xl bg-[#f4f4f0]">
            <p className="font-black uppercase text-gray-500">Belum ada laporan pada halaman ini.</p>
          </div>
        )}

        <div className="space-y-4">
          {rows.map(row => (
            <div key={row.id} className="bg-[#f4f4f0] border-2 border-black rounded-xl p-5 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)]">
              <div className="flex flex-col md:flex-row justify-between items-start gap-4 mb-3">
                <div>
                  <h3 className="text-xl font-black uppercase leading-tight mb-1">{row.name}</h3>
                  <p className="text-xs font-bold text-gray-600 break-all">{row.email} · {row.phone}</p>
                  <time className="text-xs font-bold text-gray-400 block mt-1" dateTime={row.created_at}>
                    {new Date(row.created_at).toLocaleString("id-ID")}
                  </time>
                </div>
                
                <div className="shrink-0 w-full md:w-auto">
                  <label className="block text-xs font-black uppercase mb-1.5">Status Laporan</label>
                  <select 
                    disabled={busy} 
                    value={row.status} 
                    onChange={event => update(row.id, event.target.value as ReportStatus)}
                    className="w-full md:w-auto bg-white border-2 border-black rounded-lg px-3 py-2 font-bold text-sm focus:outline-none focus:shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] cursor-pointer appearance-none"
                  >
                    {Object.entries(reportLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                  </select>
                </div>
              </div>
              
              <p className="mt-3 whitespace-pre-wrap break-words font-bold text-sm bg-white p-3 border-2 border-black border-dashed rounded-lg">{row.reason}</p>
              <p className="mt-3 text-xs font-bold text-gray-400 break-all">Kode: <span className="bg-white px-1 border border-gray-400">{row.id}</span></p>
            </div>
          ))}
        </div>

        {(page > 0 || more) && (
          <div className="mt-8 flex gap-3">
            <button 
              disabled={!page} 
              onClick={() => setPage(page - 1)}
              className="flex-1 flex items-center justify-center gap-2 px-5 py-3 bg-white border-2 border-black rounded-xl font-black uppercase text-sm shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:bg-gray-50 active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ChevronLeft size={18} strokeWidth={3} /> Sebelumnya
            </button>
            <button 
              disabled={!more} 
              onClick={() => setPage(page + 1)}
              className="flex-1 flex items-center justify-center gap-2 px-5 py-3 bg-white border-2 border-black rounded-xl font-black uppercase text-sm shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:bg-gray-50 active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Berikutnya <ChevronRight size={18} strokeWidth={3} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ────────────────────────────────────────────────────────
// 3. BANNERPANEL (With Custom Dropdown)
// ────────────────────────────────────────────────────────
const BANNER_KINDS = [
  { value: "community", label: "Gabung Komunitas" },
  { value: "flash_sale", label: "Flash Sale" }
] as const;

export function BannerPanel() {
  const [banner, setBanner] = useState<StoreBanner>(defaultBanner);
  const [ends, setEnds] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  // Custom Dropdown State
  const [isKindOpen, setIsKindOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/store/banner?edit=1", { signal: controller.signal })
      .then(async response => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        setBanner(data);
        if (data.ends_at) {
          const date = new Date(data.ends_at);
          setEnds(new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16));
        }
      })
      .catch(error => { if (!controller.signal.aborted) setStatus(error.message); });
    return () => controller.abort();
  }, []);

  // Click outside untuk nutup dropdown
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsKindOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setStatus("");
    try {
      const res = await fetch("/api/store/banner", {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...banner, ends_at: ends ? new Date(ends).toISOString() : null }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setBanner(data); setStatus("Banner tersimpan");
    } catch (error) { setStatus(error instanceof Error ? error.message : "Banner belum tersimpan"); }
    finally { setBusy(false); }
  }

  const inputClass = "w-full bg-[#f4f4f0] border-2 border-black rounded-xl px-4 py-3 font-bold placeholder:text-gray-400 focus:outline-none focus:ring-0 focus:shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] focus:-translate-y-0.5 focus:bg-white transition-all appearance-none";

  return (
    <div className="bg-white border-4 border-black rounded-2xl p-6 sm:p-8 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] w-full">
      <div className="flex items-center gap-3 mb-6 pb-4 border-b-4 border-black border-dashed">
        <div className="w-12 h-12 bg-purple-300 border-2 border-black rounded-xl flex items-center justify-center shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
          <Megaphone size={24} strokeWidth={2.5} className="text-black" />
        </div>
        <h2 className="text-2xl font-black uppercase">Banner Landing Page</h2>
      </div>

      {/* max-w-2xl DIHAPUS agar form memanjang penuh */}
      <form onSubmit={save} className="grid gap-6 w-full">
        
        {/* CUSTOM DROPDOWN */}
        <div className="relative z-20" ref={dropdownRef}>
          <label className="block text-sm font-black uppercase mb-2">Jenis Banner</label>
          <button
            type="button"
            onClick={() => setIsKindOpen(!isKindOpen)}
            className={`${inputClass} flex justify-between items-center text-left`}
          >
            {BANNER_KINDS.find(k => k.value === banner.kind)?.label || "Pilih Jenis"}
            <ChevronDown className={`w-5 h-5 transition-transform duration-200 ${isKindOpen ? "rotate-180" : ""}`} strokeWidth={3} />
          </button>

          {isKindOpen && (
            <div className="absolute top-full left-0 mt-2 w-full bg-white border-2 border-black rounded-xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150">
              {BANNER_KINDS.map((kind) => (
                <button
                  key={kind.value}
                  type="button"
                  onClick={() => { setBanner({ ...banner, kind: kind.value }); setIsKindOpen(false); }}
                  className={`w-full text-left px-4 py-3 font-bold text-sm flex items-center justify-between border-b-2 border-black border-opacity-20 last:border-b-0 transition-colors ${
                    banner.kind === kind.value ? "bg-yellow-300 text-black" : "text-gray-700 hover:bg-gray-100 hover:text-black"
                  }`}
                >
                  {kind.label}
                  {banner.kind === kind.value && <Check className="w-4 h-4" strokeWidth={3} />}
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <label className="block text-sm font-black uppercase mb-2">Judul Banner</label>
          <input 
            required minLength={3} maxLength={100} 
            value={banner.title} 
            onChange={event => setBanner({ ...banner, title: event.target.value })} 
            className={inputClass} 
          />
        </div>

        <div>
          <label className="block text-sm font-black uppercase mb-2">Isi Banner</label>
          <textarea 
            maxLength={240} 
            value={banner.detail} 
            onChange={event => setBanner({ ...banner, detail: event.target.value })} 
            className={`${inputClass} resize-none`} 
            rows={4}
          />
        </div>

        {banner.kind === "flash_sale" && (
          <div>
            <label className="block text-sm font-black uppercase mb-2">Berakhir Pada (Waktu Perangkat)</label>
            <input 
              type="datetime-local" 
              required 
              value={ends} 
              onChange={event => setEnds(event.target.value)} 
              className={inputClass} 
            />
            <p className="text-xs font-bold text-black mt-2 bg-yellow-300 border-2 border-black p-3 rounded-xl shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] inline-block">
              ⚠️ Atur harga promo di submenu produk terkait.
            </p>
          </div>
        )}

        <label className="flex items-center gap-3 bg-[#f4f4f0] border-2 border-black p-5 rounded-xl shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] cursor-pointer w-full">
          <input 
            type="checkbox" 
            checked={banner.active} 
            onChange={event => setBanner({ ...banner, active: event.target.checked })} 
            className="w-6 h-6 accent-black border-2 border-black cursor-pointer shrink-0"
          /> 
          <span className="font-black uppercase text-sm">Tampilkan Banner di Halaman Utama</span>
        </label>

        <button 
          disabled={busy}
          className="mt-2 px-8 py-4 bg-yellow-400 border-2 border-black rounded-xl font-black uppercase text-sm shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:bg-yellow-500 active:translate-x-[4px] active:translate-y-[4px] active:shadow-none transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 w-full sm:w-fit"
        >
          {busy ? "Menyimpan..." : <><Save size={18} strokeWidth={3} /> Simpan Banner</>}
        </button>

        {status && (
          <div className={`mt-2 p-4 border-2 border-black rounded-xl shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] flex items-center gap-3 ${status.toLowerCase().includes("belum") || status.toLowerCase().includes("gagal") ? "bg-red-400" : "bg-green-300"}`}>
            <AlertCircle size={20} strokeWidth={2.5} />
            <p className="font-black uppercase text-sm">{status}</p>
          </div>
        )}
      </form>
    </div>
  );
}