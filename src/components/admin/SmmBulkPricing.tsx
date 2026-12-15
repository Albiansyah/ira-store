"use client";

import { useState, type FormEvent } from "react";

type Preview = {
  matched: number;
  skipped: number;
  belowCost: number;
  noPlatform: number;
  count: number;
  minPrice: number | null;
  maxPrice: number | null;
  examples: { name: string; cost: number; previous_price: number | null; price: number; is_active: boolean }[];
  preview: string;
};
const platforms = [
  ["all", "Semua platform"], ["instagram", "Instagram"], ["tiktok", "TikTok"], ["youtube", "YouTube"],
  ["facebook", "Facebook"], ["twitter", "X / Twitter"], ["threads", "Threads"], ["telegram", "Telegram"],
  ["twitch", "Twitch"], ["spotify", "Spotify"], ["soundcloud", "SoundCloud"],
];
const field = "block w-full mt-1 rounded-lg border-2 border-black bg-white p-2 font-bold";
const action = "min-h-11 rounded-lg border-2 border-black px-4 font-bold disabled:opacity-50";
const rupiah = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });

export default function SmmBulkPricing({ onApplied }: { onApplied: () => void }) {
  const [platform, setPlatform] = useState("instagram");
  const [search, setSearch] = useState("");
  const [draftsOnly, setDraftsOnly] = useState(true);
  const [mode, setMode] = useState<"fixed" | "markup">("markup");
  const [value, setValue] = useState("");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);

  function resetPreview() {
    setPreview(null);
    setMessage("");
    setFailed(false);
  }

  async function send(apply: boolean) {
    if (busy || (apply && !preview?.count)) return;
    setBusy(true);
    setMessage("");
    setFailed(false);
    try {
      const amount = Number(value);
      const response = await fetch("/api/admin/smm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: apply ? "bulkApply" : "bulkPreview",
          platform, search, draftsOnly, mode,
          value: mode === "markup" ? Math.round(amount * 100) : amount,
          ...(apply ? { preview: preview?.preview } : {}),
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        if (response.status === 409) setPreview(null);
        throw new Error(result.error);
      }
      if (apply) {
        setPreview(null);
        setMessage(`${result.updated} layanan diperbarui.${result.skipped ? ` ${result.skipped} dilewati.` : ""}`);
        onApplied();
      } else {
        setPreview(result as Preview);
      }
    } catch (error) {
      setFailed(true);
      setMessage(error instanceof Error ? error.message : "Harga massal belum bisa diproses.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="rounded-xl border-2 border-black bg-cyan-50 p-4">
      <summary className="cursor-pointer text-lg font-black">Atur Harga Massal</summary>
      <form className="mt-4 space-y-4" onSubmit={(event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        void send(false);
      }}>
        <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="font-bold">Platform
            <select className={field} value={platform} onChange={event => { setPlatform(event.target.value); resetPreview(); }}>
              {platforms.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </label>
          <label className="font-bold">Nama, kategori, atau ID
            <input className={field} maxLength={100} placeholder="Contoh: Followers" value={search}
              onChange={event => { setSearch(event.target.value); resetPreview(); }} />
          </label>
          <label className="font-bold">Skema harga
            <select className={field} value={mode} onChange={event => {
              setMode(event.target.value === "fixed" ? "fixed" : "markup");
              setValue("");
              resetPreview();
            }}>
              <option value="markup">Markup atas modal</option>
              <option value="fixed">Harga tetap per 1.000</option>
            </select>
          </label>
          <label className="font-bold">{mode === "markup" ? "Markup (%)" : "Harga tetap (Rp/1.000)"}
            <input className={field} type="number" required value={value}
              min={mode === "markup" ? 0 : 1} max={mode === "markup" ? 1000 : 100000000}
              step={mode === "markup" ? "0.01" : 1}
              onChange={event => { setValue(event.target.value); resetPreview(); }} />
          </label>
          <label className="flex items-center gap-2 font-bold sm:col-span-2">
            <input type="checkbox" checked={draftsOnly}
              onChange={event => { setDraftsOnly(event.target.checked); resetPreview(); }} /> Hanya layanan draf
          </label>
        </fieldset>
        <p className="text-sm">Filter berlaku untuk semua halaman katalog. Status publikasi tiap layanan tetap sama.</p>
        <div className="flex flex-wrap gap-3">
          <button className={`${action} bg-white`} disabled={busy}>{busy && !preview ? "Memeriksa..." : "Pratinjau Harga"}</button>
          {preview && preview.count > 0 && <button type="button" className={`${action} bg-yellow-400`} disabled={busy}
            onClick={() => void send(true)}>
            {busy ? "Memproses..." : `Terapkan ke ${preview.count.toLocaleString("id-ID")} Layanan`}
          </button>}
        </div>
      </form>
      {message && <p role={failed ? "alert" : "status"} className={`mt-3 font-bold ${failed ? "text-red-800" : ""}`}>{message}</p>}
      {preview && (
        <div className="mt-4 space-y-2 rounded-lg border-2 border-black bg-white p-3">
          <p className="font-black">{preview.matched.toLocaleString("id-ID")} cocok, {preview.count.toLocaleString("id-ID")} akan berubah</p>
          {preview.minPrice !== null && preview.maxPrice !== null && <p>Harga baru per 1.000: {rupiah.format(preview.minPrice)} sampai {rupiah.format(preview.maxPrice)}</p>}
          {preview.skipped > 0 && <p className="text-sm">
            {preview.skipped.toLocaleString("id-ID")} dilewati karena platform belum jelas{preview.noPlatform ? ` (${preview.noPlatform})` : ""},
            modal belum tersedia, atau harga di luar batas{preview.belowCost ? ` (${preview.belowCost} di bawah modal)` : ""}.
          </p>}
          {preview.examples.length > 0 && <ul className="divide-y divide-gray-200">
            {preview.examples.map((item, index) => <li key={index} className="flex flex-wrap justify-between gap-x-3 py-2 text-sm">
              <span className="min-w-0 break-words">{item.name}{item.is_active ? " · Aktif" : ""}</span>
              <span className="font-bold">
                {item.previous_price === null ? "Belum diatur" : rupiah.format(item.previous_price)}
                {" → "}{rupiah.format(item.price)} · Modal {rupiah.format(item.cost)}
              </span>
            </li>)}
          </ul>}
        </div>
      )}
    </details>
  );
}
