"use client";

import SmmBulkPricing from "./SmmBulkPricing";
import { useEffect, useState, type FormEvent } from "react";
import { smmCostPerThousand, smmDomains, smmPricePerThousand, type SmmPricing, type SmmSettings } from "@/lib/smmPricing";

type Row = { id: string; name: string; category: string | null; is_active: boolean; smm_service_id: string;
  smm_offer: { currency: string; rate: string; min: number; max: number } | null; smm_pricing: SmmPricing | null;
  provider_checked_at: string | null };
const endpoint = "/api/admin/smm";
const field = "w-full rounded-lg border-2 border-black bg-white p-2 font-bold";
const rupiah = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });

export default function SmmManager() {
  const [rows, setRows] = useState<Row[]>([]);
  const [market, setMarket] = useState<SmmSettings | null>(null);
  const [balanceCurrency, setCurrency] = useState("");
  const [enabled, setEnabled] = useState(false);
  const [editing, setEditing] = useState<Row | null>(null);
  const [pricingMode, setPricingMode] = useState<"fixed" | "markup">("markup");
  const [search, setSearch] = useState("");
  const [offset, setOffset] = useState(0);
  const [total, setTotal] = useState(0);
  const [refresh, setRefresh] = useState(0);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ q: search, offset: String(offset) });
        const response = await fetch(endpoint + "?" + params, { signal: controller.signal });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error);
        if (controller.signal.aborted) return;
        setMarket(result.market);
        setRows(result.products);
        setTotal(result.total ?? 0);
        setEnabled(result.enabled);
      } catch (error) {
        if (!controller.signal.aborted) setFeedback(error instanceof Error ? error.message : "Data belum tersedia");
      }
    }, 200);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [search, offset, refresh]);

  async function submit(body: object, success: string) {
    setBusy(true);
    setFeedback("");
    try {
      const response = await fetch(endpoint, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      if (result.currency) setCurrency(result.currency);
      setRefresh(value => value + 1);
      setFeedback(result.count == null ? success : `${result.count} layanan tersinkron. Produk baru disimpan sebagai draf.`);
      return true;
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "Perubahan belum tersimpan");
      return false;
    } finally {
      setBusy(false);
    }
  }

  function saveMarket(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void submit({ action: "settings", rupiah_rate: Number(form.get("rate")) }, "Kurs tersimpan.");
  }

  async function saveProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    const form = new FormData(event.currentTarget);
    const saved = await submit({
      action: "product", id: editing.id, mode: pricingMode,
      domain: form.get("domain"), name: form.get("name"), active: form.get("active") === "on",
      fixed_price: pricingMode === "fixed" ? Number(form.get("fixed_price")) : 0,
      markup_bps: pricingMode === "markup" ? Math.round(Number(form.get("markup")) * 100) : 0,
    }, "Pengaturan layanan tersimpan.");
    if (saved) setEditing(null);
  }

  return (
    <section className="bg-white border-4 border-black rounded-2xl p-4 sm:p-7 space-y-5">
      <header className="space-y-2">
        <h2 className="text-2xl font-black">Layanan IndoSMM</h2>
        <p>Sinkronkan layanan, pilih platform tujuan, dan tentukan harga per 1.000 unit.</p>
        <p className="text-sm font-bold">Penjualan otomatis {enabled ? "diaktifkan di server" : "masih dijeda di server"}.</p>
      </header>
      <div className="flex flex-wrap items-end gap-4">
        <button type="button" disabled={busy} className="min-h-11 border-2 border-black bg-yellow-400 rounded-lg px-4 font-bold"
          onClick={() => void submit({ action: "sync" }, "Katalog tersinkron.")}>Sinkronkan IndoSMM</button>
        <form onSubmit={saveMarket} className="flex flex-wrap items-end gap-2">
          <label className="font-bold">Kurs Rp per satu unit mata uang panel
            <input key={market?.rupiah_rate ?? balanceCurrency} name="rate" min={1} max={100000} type="number"
              className={field} defaultValue={market?.rupiah_rate ?? (balanceCurrency === "IDR" ? 1 : undefined)} />
          </label>
          <button className="min-h-11 border-2 border-black bg-white rounded-lg px-3 font-bold" disabled={busy}>Simpan Kurs</button>
        </form>
        {balanceCurrency || market ? <p className="text-sm">Mata uang panel: <strong>{balanceCurrency || market?.currency}</strong></p> : null}
      </div>
      {feedback && <p role="status" className="rounded-lg bg-cyan-100 p-3 font-bold">{feedback}</p>}
      <SmmBulkPricing onApplied={() => { setEditing(null); setRefresh(value => value + 1); }} />
      {editing && (
        <form onSubmit={saveProduct} key={editing.id} className="grid gap-3 sm:grid-cols-2 rounded-xl border-2 border-black bg-cyan-50 p-4">
          <label className="font-bold">Nama layanan
            <input className={field} name="name" required maxLength={120} defaultValue={editing.name} />
          </label>
          <label className="font-bold">Platform tujuan
            <select className={field} name="domain" required defaultValue={editing.smm_pricing?.domain ?? ""}>
              <option value="">Pilih platform</option>
              {smmDomains.map(domain => <option key={domain} value={domain}>{domain}</option>)}
            </select>
          </label>
          <label className="font-bold">Skema harga
            <select className={field} value={pricingMode} onChange={event => setPricingMode(event.target.value === "fixed" ? "fixed" : "markup")}>
              <option value="markup">Markup (%) atas modal</option>
              <option value="fixed">Harga tetap (Rp/1.000)</option>
            </select>
          </label>
          {pricingMode === "fixed" ? (
            <label className="font-bold">Harga tetap (Rp/1.000)
              <input className={field} type="number" name="fixed_price" min={1} max={100000000} required defaultValue={editing.smm_pricing?.fixed_price || undefined} />
            </label>
          ) : (
            <label className="font-bold">Markup (%)
              <input className={field} type="number" name="markup" min={0} max={1000} step="0.01" required defaultValue={(editing.smm_pricing?.markup_bps ?? 0) / 100} />
            </label>
          )}
          <label className="font-bold flex items-center gap-2"><input type="checkbox" name="active" defaultChecked={editing.is_active} /> Tampilkan di katalog</label>
          <div className="flex gap-3">
            <button className="min-h-11 px-3 border-2 border-black bg-yellow-400 rounded-lg font-bold" disabled={busy}>Simpan Layanan</button>
            <button type="button" className="min-h-11 font-bold underline" onClick={() => setEditing(null)}>Batal</button>
          </div>
        </form>
      )}
      <label className="block font-bold">Cari nama layanan atau ID IndoSMM
        <input className={field} value={search} onChange={event => { setSearch(event.target.value); setOffset(0); }} />
      </label>
      <ul className="divide-y divide-black border-y border-black">
        {rows.map(row => {
          const comparable = market && row.smm_offer?.currency === market.currency;
          const cost = comparable ? smmCostPerThousand(row.smm_offer?.rate, market.rupiah_rate) : null;
          const price = comparable && row.smm_pricing ? smmPricePerThousand(row.smm_offer?.rate, market, row.smm_pricing) : null;
          return (
            <li key={row.id} className="flex flex-wrap justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="font-black break-words">{row.name}</p>
                <p className="text-sm">#{row.smm_service_id} ? {row.category} ? {row.is_active ? "Aktif" : "Draf"}</p>
                <p className="text-sm">{cost !== null ? `Modal ${rupiah.format(cost)} / 1.000` : "Modal rupiah belum tersedia"}
                  {price !== null ? ` ? Jual ${rupiah.format(price)} / 1.000` : ""}</p>
              </div>
              <button type="button" className="min-h-11 px-3 rounded-lg border-2 border-black font-bold"
                onClick={() => { setEditing(row); setPricingMode(row.smm_pricing?.mode ?? "markup"); }}>
                Atur Harga
              </button>
            </li>
          );
        })}
      </ul>
      {!rows.length && <p>Belum ada layanan. Sinkronkan katalog atau ubah pencarian.</p>}
      {total > 50 && <div className="flex items-center gap-3">
        <button type="button" className="p-2 underline" disabled={offset === 0} onClick={() => setOffset(value => value - 50)}>Sebelumnya</button>
        <span>{Math.floor(offset / 50) + 1} / {Math.ceil(total / 50)}</span>
        <button type="button" className="p-2 underline" disabled={offset + 50 >= total} onClick={() => setOffset(value => value + 50)}>Berikutnya</button>
      </div>}
    </section>
  );
}
