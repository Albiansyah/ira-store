"use client";

import { useEffect, useState, type FormEvent } from "react";
import { recommendationCategories, recommendationSources, type Recommendation } from "@/lib/cartRecommendations";
import type { CatalogProduct } from "@/lib/publicCatalog";

const endpoint = "/api/store/cart-recommendations";
const field = "block w-full rounded-lg border-2 border-black bg-white p-2 mt-1";

function emptyRule(source: string): Recommendation {
  return { source, title: "", detail: "", active: true, category: "ebook", product_id: null };
}

export default function CartRecommendationEditor() {
  const [rules, setRules] = useState<Recommendation[]>([]);
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [rule, setRule] = useState(emptyRule("*"));
  const [busy, setBusy] = useState(true);
  const [feedback, setFeedback] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const [settings, catalog] = await Promise.all([
          fetch(endpoint + "?edit=1", { signal: controller.signal }),
          fetch("/api/products", { signal: controller.signal }),
        ]);
        const data = await settings.json();
        if (!settings.ok) throw new Error(data.error);
        if (!catalog.ok) throw new Error("Daftar produk belum bisa dimuat");
        const choices = await catalog.json();
        if (controller.signal.aborted) return;
        setRules(data);
        setRule(data.find((item: Recommendation) => item.source === "*") ?? emptyRule("*"));
        setProducts(choices);
      } catch (error) {
        if (!controller.signal.aborted) setFeedback(error instanceof Error ? error.message : "Pengaturan belum bisa dimuat");
      } finally {
        if (!controller.signal.aborted) setBusy(false);
      }
    }
    void load();
    return () => controller.abort();
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setFeedback("");
    try {
      const response = await fetch(endpoint, {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(rule),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setRules(rows => [...rows.filter(item => item.source !== data.source), data]);
      setRule(data);
      setFeedback("Rekomendasi tersimpan.");
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "Rekomendasi belum tersimpan");
    } finally {
      setBusy(false);
    }
  }

  const byProduct = rule.category === null;
  return (
    <section className="bg-white border-4 border-black rounded-2xl p-5 sm:p-8 space-y-4">
      <h2 className="text-xl font-black">Rekomendasi Keranjang</h2>
      <form className="grid gap-4 sm:grid-cols-2" onSubmit={save}>
        <label className="font-bold">Setelah pelanggan menambah
          <select className={field} value={rule.source} disabled={busy} onChange={event => {
            const source = event.target.value;
            setRule(rules.find(item => item.source === source) ?? emptyRule(source));
            setFeedback("");
          }}>
            {Object.entries(recommendationSources).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="font-bold">Jenis tujuan
          <select className={field} value={byProduct ? "product" : "category"} onChange={event =>
            setRule({ ...rule, category: event.target.value === "product" ? null : "ebook", product_id: null })}>
            <option value="category">Kategori katalog</option>
            <option value="product">Produk tertentu</option>
          </select>
        </label>
        <label className="font-bold">Judul rekomendasi
          <input className={field} required minLength={3} maxLength={120} value={rule.title}
            placeholder="Mau belajar bikin video dengan Muse?"
            onChange={event => setRule({ ...rule, title: event.target.value })} />
        </label>
        <label className="font-bold">Tujuan
          {byProduct ? (
            <select className={field} required value={rule.product_id ?? ""} onChange={event => setRule({ ...rule, product_id: event.target.value || null })}>
              <option value="">Pilih produk</option>
              {rule.product_id && !products.some(product => product.id === rule.product_id) && <option value={rule.product_id}>Produk lama (nonaktif)</option>}
              {products.map(product => <option key={product.id} value={product.id}>{product.name}</option>)}
            </select>
          ) : (
            <select className={field} value={rule.category ?? ""} onChange={event => setRule({ ...rule, category: event.target.value })}>
              {Object.entries(recommendationCategories).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          )}
        </label>
        <label className="font-bold sm:col-span-2">Deskripsi opsional
          <textarea className={field} maxLength={240} rows={2} value={rule.detail} onChange={event => setRule({ ...rule, detail: event.target.value })} />
        </label>
        <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
          <label className="inline-flex gap-2 items-center font-bold">
            <input type="checkbox" checked={rule.active} onChange={event => setRule({ ...rule, active: event.target.checked })} /> Aktifkan rekomendasi
          </label>
          <button className="min-h-11 px-4 rounded-lg border-2 border-black bg-yellow-400 font-black" disabled={busy}>
            {busy ? "Memuat..." : "Simpan Rekomendasi"}
          </button>
          {feedback && <p role="status" className="text-sm font-bold">{feedback}</p>}
        </div>
      </form>
    </section>
  );
}
