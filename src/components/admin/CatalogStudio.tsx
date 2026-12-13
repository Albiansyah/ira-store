"use client";

import { useEffect, useState } from "react";
import { ImagePlus, UploadCloud, CheckCircle2, AlertCircle } from "lucide-react";
import ProductMark from "@/components/ProductMark";

type Product = { id: string; name: string; description: string | null; price: number; product_type: string; is_active: boolean; image_url: string | null };
type Upload = { key: string; file: File; productId: string; status: string };

function getMatch(file: File, products: Product[]) {
  const name = file.name.replace(/\.[^.]+$/, "").toLowerCase().trim();
  const id = products.find(product => product.id.toLowerCase() === name)?.id;
  const matches = products.filter(product => product.name.trim().toLowerCase() === name);
  return id ?? (matches.length === 1 ? matches[0].id : "");
}

function LogoPreview({ file }: { file: File }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);
  return url ? <img src={url} alt="" className="w-12 h-12 shrink-0 border-2 border-black rounded-lg bg-white object-contain shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]" /> : null;
}

export default function CatalogStudio() {
  const [products, setProducts] = useState<Product[]>([]);
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/admin/catalog", { signal: controller.signal })
      .then(async response => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error);
        setProducts(result);
      })
      .catch(error => { if (!controller.signal.aborted) setStatus(error.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);

  function storeProduct(product: Product) {
    setProducts(current => [...current.filter(row => row.id !== product.id), product]
      .sort((left, right) => left.name.localeCompare(right.name, "id")));
  }

  const pending = uploads.filter(upload => upload.status !== "Tersimpan");
  const ready = pending.length > 0 && pending.every(upload => upload.productId) &&
    new Set(pending.map(upload => upload.productId)).size === pending.length;

  async function uploadLogos() {
    if (!ready || busy) return;
    setBusy(true);
    try {
      for (const upload of pending) {
        const form = new FormData();
        form.set("productId", upload.productId);
        form.set("logo", upload.file);
        let resultStatus = "Tersimpan";
        try {
          const response = await fetch("/api/admin/catalog", { method: "PUT", body: form });
          const result = await response.json();
          if (!response.ok) throw new Error(result.error || "Upload gagal");
          storeProduct(result);
        } catch (error) {
          resultStatus = error instanceof Error ? error.message : "Upload gagal";
        }
        setUploads(current => current.map(row => row.key === upload.key ? { ...row, status: resultStatus } : row));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="bg-white border-4 border-black rounded-2xl p-6 sm:p-8 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] space-y-6">
      
      {/* ─── HEADER ─── */}
      <div className="flex items-center gap-4 border-b-4 border-black border-dashed pb-4">
        <div className="w-12 h-12 bg-cyan-300 border-2 border-black rounded-xl flex items-center justify-center shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
          <ImagePlus size={24} className="text-black" strokeWidth={2.5} />
        </div>
        <div>
          <h2 className="text-2xl font-black uppercase">Bulk Logo Produk</h2>
          <p className="text-sm font-bold text-gray-500">Upload banyak logo sekaligus.</p>
        </div>
      </div>

      {/* ─── INFO BOX ─── */}
      <div className="bg-[#f4f4f0] border-2 border-black p-4 rounded-xl flex items-start gap-3 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
        <AlertCircle size={20} className="text-black shrink-0 mt-0.5" strokeWidth={2.5} />
        <p className="text-sm font-bold text-gray-700 leading-relaxed">
          Pilih file PNG, JPG, atau WebP (Maks. 1 MB). Nama file yang sama dengan nama atau ID produk akan dicocokkan otomatis.
        </p>
      </div>

      {/* ─── DROPZONE ─── */}
      <div className="relative group">
        <input 
          type="file" 
          accept=".png,.jpg,.jpeg,.webp" 
          multiple 
          disabled={busy || loading}
          onChange={event => {
            const files = Array.from(event.target.files ?? []);
            setUploads(files.map(file => ({ key: crypto.randomUUID(), file, productId: getMatch(file, products), status: "" })));
            event.target.value = "";
          }} 
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10 disabled:cursor-not-allowed" 
        />
        <div className="border-4 border-black border-dashed rounded-3xl p-8 sm:p-12 text-center bg-[#f4f4f0] group-hover:bg-gray-100 transition-colors">
          <div className="w-16 h-16 bg-white border-2 border-black rounded-full flex items-center justify-center mx-auto mb-4 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] group-hover:-translate-y-1 transition-transform">
            <UploadCloud className="w-8 h-8 text-black" strokeWidth={2.5} />
          </div>
          <p className="font-black uppercase text-xl mb-1">Pilih File Logo</p>
          <p className="font-bold text-gray-500 text-sm">Atau tarik dan lepas file ke sini</p>
        </div>
      </div>

      {/* ─── UPLOAD LIST ─── */}
      {uploads.length > 0 && (
        <div className="space-y-4 pt-4 border-t-4 border-black border-dashed">
          <h3 className="font-black uppercase text-lg">Antrean Upload ({uploads.length})</h3>
          
          <div className="space-y-3">
            {uploads.map(upload => (
              <div key={upload.key} className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 bg-white border-2 border-black rounded-xl shadow-[3px_3px_0px_0px_rgba(0,0,0,1)]">
                
                <div className="flex items-center gap-4 min-w-0 flex-1">
                  <LogoPreview file={upload.file} />
                  <div className="min-w-0">
                    <p className="font-bold text-sm truncate">{upload.file.name}</p>
                    <p className={`text-xs font-black uppercase mt-1 inline-block px-2 py-0.5 border border-black rounded ${upload.status === "Tersimpan" ? "bg-green-300" : upload.status ? "bg-red-400" : "bg-gray-200"}`}>
                      {upload.status || "Menunggu"}
                    </p>
                  </div>
                </div>

                <div className="w-full sm:w-64 shrink-0">
                  <select 
                    aria-label={`Produk untuk ${upload.file.name}`} 
                    value={upload.productId} 
                    disabled={busy || upload.status === "Tersimpan"}
                    onChange={event => setUploads(current => current.map(row => row.key === upload.key ? { ...row, productId: event.target.value } : row))}
                    className="w-full bg-[#f4f4f0] border-2 border-black rounded-lg px-3 py-2.5 font-bold text-sm focus:outline-none focus:shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] focus:bg-white transition-all appearance-none cursor-pointer disabled:opacity-50"
                  >
                    <option value="">-- Pilih Produk --</option>
                    {products.map(product => <option value={product.id} key={product.id}>{product.name} · {product.id.slice(0,8)}</option>)}
                  </select>
                </div>

              </div>
            ))}
          </div>

          {!ready && pending.length > 0 && (
            <div className="p-3 bg-yellow-300 border-2 border-black rounded-xl shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
              <p className="text-xs font-black uppercase text-black">⚠️ Pilih produk yang berbeda untuk setiap file.</p>
            </div>
          )}

          <button 
            type="button" 
            disabled={!ready || busy} 
            onClick={uploadLogos}
            className="w-full sm:w-auto px-8 py-4 mt-2 bg-green-400 border-2 border-black rounded-xl font-black uppercase text-sm shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:bg-green-500 active:translate-x-[4px] active:translate-y-[4px] active:shadow-none transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {busy ? (
              <><div className="w-5 h-5 border-4 border-black border-t-transparent rounded-full animate-spin" /> Memproses...</>
            ) : (
              <><CheckCircle2 size={20} strokeWidth={3} /> Simpan {pending.length} Logo</>
            )}
          </button>
        </div>
      )}

      {/* ─── PRODUCT LIST ─── */}
      <div className="border-2 border-black rounded-xl overflow-hidden mt-6">
        <div className="bg-gray-50 p-4 border-b-2 border-black font-black uppercase text-sm">
          Daftar Produk Terdaftar ({products.length})
        </div>
        <ul className="divide-y-2 divide-black max-h-72 overflow-y-auto bg-white">
          {loading ? (
            <li className="p-4 text-center font-black animate-pulse">Memuat katalog...</li>
          ) : products.length === 0 ? (
            <li className="p-4 text-center font-bold text-gray-500">Belum ada produk.</li>
          ) : (
            products.map(product => (
              <li key={product.id} className="p-3 flex items-center gap-3 hover:bg-gray-50 transition-colors">
                <ProductMark type={product.product_type} image={product.image_url} className="w-10 h-10 shrink-0" />
                <span className="font-bold text-sm truncate">{product.name}</span>
              </li>
            ))
          )}
        </ul>
      </div>

      {/* ─── GLOBAL STATUS ─── */}
      {status && (
        <div className="p-4 bg-red-400 border-2 border-black rounded-xl shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] flex items-center gap-3">
          <AlertCircle className="w-5 h-5 text-black shrink-0" strokeWidth={2.5} />
          <p className="font-black uppercase text-sm text-black">{status}</p>
        </div>
      )}

    </div>
  );
}