"use client";

import { FormEvent, useEffect, useState, useRef } from "react";
import {
  ImagePlus, Pencil, Plus, Search, Trash2, X, CheckCircle2, AlertCircle,
  ToggleLeft, ToggleRight, ChevronDown, Check, Shield, Key, User, Clock,
  Globe, Percent
} from "lucide-react";
import ProductMark, { productLabels } from "@/components/ProductMark";
import { categoryLabels, type CatalogCategory, type ManagedProductType } from "@/lib/productCategories";
import { checkoutPrice } from "@/lib/price";

type Product = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  discount_price: number | null;
  unit_count: number;
  product_type: ManagedProductType;
  image_url?: string | null;
  file_url: string | null;
  provider_sku?: string | null;
  is_active: boolean;
  // Field tambahan untuk AI
  platform?: string | null;
  duration?: string | null;
  has_warranty?: boolean;
  warranty_duration?: string | null;
  username?: string | null;
  password?: string | null;
  api_key?: string | null;
  min_margin?: number | null;
};

const rupiah = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });
const label = "block text-xs sm:text-sm font-black uppercase mb-2";
const inputClass = "w-full bg-[#f4f4f0] border-2 border-black rounded-xl px-3 sm:px-4 py-2.5 sm:py-3 font-bold placeholder:text-gray-400 focus:outline-none focus:ring-0 focus:shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] focus:-translate-y-0.5 focus:bg-white transition-all appearance-none text-sm sm:text-base";
const endpoint = "/api/admin/catalog";

const AI_TYPES = [
  { value: "ai", label: "Produk AI (Akun Siap Pakai)" },
  { value: "ai_subscription", label: "Langganan AI (API Key / Token)" }
];

const PLATFORMS = [
  "OpenAI", "Claude", "Gemini", "DeepSeek", "GLM", "Muse", "MiniMax", "Kimi", "mt5"
];

// Mapping logo platform populer (bisa diperluas)
const PLATFORM_LOGOS: Record<string, string> = {
  openai: "https://upload.wikimedia.org/wikipedia/commons/4/4d/OpenAI_Logo.svg",
  claude: "https://upload.wikimedia.org/wikipedia/commons/8/8a/Claude_AI_logo.svg",
  gemini: "https://upload.wikimedia.org/wikipedia/commons/8/8a/Google_Gemini_logo.svg",
  deepseek: "https://upload.wikimedia.org/wikipedia/commons/6/6a/DeepSeek_logo.svg",
  glm: "https://upload.wikimedia.org/wikipedia/commons/0/0e/Zhipu_AI_logo.svg",
  muse: "https://upload.wikimedia.org/wikipedia/commons/2/2e/Muse_logo.svg",
};

export default function ProductManager({ category, add = false, stock = false }: { category: CatalogCategory; add?: boolean; stock?: boolean }) {
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState("");
  const [editor, setEditor] = useState<{ product: Product | null } | null>(add ? { product: null } : null);
  const [deleting, setDeleting] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [formError, setFormError] = useState("");

  // State AI
  const [aiType, setAiType] = useState<string>("ai_subscription");
  const [isTypeOpen, setIsTypeOpen] = useState(false);
  const typeDropdownRef = useRef<HTMLDivElement>(null);

  // State Platform Custom Dropdown
  const [isPlatformOpen, setIsPlatformOpen] = useState(false);
  const platformDropdownRef = useRef<HTMLDivElement>(null);

  // State form kondisional AI
  const [hasWarranty, setHasWarranty] = useState(false);
  const [platform, setPlatform] = useState("");
  const [duration, setDuration] = useState("");
  const [warrantyDuration, setWarrantyDuration] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [minMargin, setMinMargin] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${endpoint}?category=${category}`, { signal: controller.signal })
      .then(async res => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        if (!controller.signal.aborted) setProducts(data);
      })
      .catch(error => { if (!controller.signal.aborted) setFeedback(error.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [category]);

  // Close dropdown jika klik di luar
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (typeDropdownRef.current && !typeDropdownRef.current.contains(event.target as Node)) {
        setIsTypeOpen(false);
      }
      if (platformDropdownRef.current && !platformDropdownRef.current.contains(event.target as Node)) {
        setIsPlatformOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Inisialisasi state AI saat buka modal
  useEffect(() => {
    if (editor?.product) {
      setAiType(editor.product.product_type);
      setPlatform(editor.product.platform ?? "");
      setDuration(editor.product.duration ?? "");
      setHasWarranty(editor.product.has_warranty ?? false);
      setWarrantyDuration(editor.product.warranty_duration ?? "");
      setUsername(editor.product.username ?? "");
      setPassword(editor.product.password ?? "");
      setApiKey(editor.product.api_key ?? "");
      setMinMargin(editor.product.min_margin?.toString() ?? "");
    } else if (editor) {
      setAiType("ai_subscription");
      setPlatform("");
      setDuration("");
      setHasWarranty(false);
      setWarrantyDuration("");
      setUsername("");
      setPassword("");
      setApiKey("");
      setMinMargin("");
    }
  }, [editor]);

  function update(product: Product) {
    setProducts(current => [...current.filter(row => row.id !== product.id), product].sort((a, b) => a.name.localeCompare(b.name, "id")));
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const file = fields.get("logo");
    if (file instanceof File && file.size > 1048576) {
      setFormError("Ukuran gambar maksimal 1 MB");
      return;
    }

    const payload: Record<string, unknown> = {
      ...Object.fromEntries(fields),
      logo: undefined,
      id: editor?.product?.id,
      type: category === "ai" ? aiType : category,
      active: fields.get("active") === "on",
    };

    // Tambahkan field AI jika category === "ai"
    if (category === "ai") {
      payload.platform = platform;
      payload.duration = duration;
      if (aiType === "ai") {
        payload.has_warranty = hasWarranty;
        payload.warranty_duration = hasWarranty ? warrantyDuration : null;
        payload.username = username;
        payload.password = password;
        delete payload.api_key;
        delete payload.min_margin;
      } else {
        payload.api_key = apiKey;
        payload.min_margin = minMargin ? Number(minMargin) : null;
        delete payload.username;
        delete payload.password;
        delete payload.has_warranty;
        delete payload.warranty_duration;
      }
    }

    setBusy(true);
    setFormError("");
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const stored: Product & { error?: string } = await response.json();
      if (!response.ok) throw new Error(stored.error || "Produk gagal disimpan");
      update(stored);
      setEditor({ product: stored });
      if (file instanceof File && file.size) {
        const image = new FormData();
        image.set("productId", stored.id);
        image.set("logo", file);
        try {
          const upload = await fetch(endpoint, { method: "PUT", body: image });
          const result = await upload.json();
          if (!upload.ok) throw new Error(result.error || "Thumbnail gagal diunggah");
          update(result);
        } catch (error) {
          setFormError(`Data produk tersimpan. ${error instanceof Error ? error.message : "Thumbnail belum tersimpan"}`);
          return;
        }
      }
      setEditor(null);
      setFeedback("Produk tersimpan");
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Produk gagal disimpan");
    } finally { setBusy(false); }
  }

  async function remove() {
    if (!deleting) return;
    setBusy(true);
    setFormError("");
    try {
      const response = await fetch(endpoint, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: deleting.id }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setProducts(current => current.filter(row => row.id !== deleting.id));
      setDeleting(null);
      setFeedback("Produk dihapus");
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Produk gagal dihapus");
    } finally { setBusy(false); }
  }

  async function availability(row: Product) {
    setBusy(true);
    try {
      const response = await fetch(endpoint, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: row.id, active: !row.is_active }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      update(result);
      setFeedback("Ketersediaan diperbarui");
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "Status belum tersimpan");
    } finally { setBusy(false); }
  }

  const row = editor?.product;
  const visible = products.filter(product => product.name.toLowerCase().includes(search.trim().toLowerCase()));

  // Helper: dapatkan logo platform
  const getPlatformLogo = (platformName: string) => {
    if (!platformName) return null;
    const key = platformName.toLowerCase().replace(/\s+/g, "");
    return PLATFORM_LOGOS[key] ?? null;
  };

  return (
    <div className="space-y-6 w-full max-w-full overflow-hidden">
      {/* ─── MAIN CARD ─── */}
      <div className="bg-white border-4 border-black rounded-2xl shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] overflow-hidden">
        <div className="p-4 sm:p-8 border-b-4 border-black bg-gray-50 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-black uppercase">
              {stock ? "Ketersediaan" : "Kelola Produk"} · {categoryLabels[category]}
            </h2>
            <p className="text-xs sm:text-sm font-bold text-gray-500 mt-1 max-w-lg">
              {stock
                ? category === "ppob" ? "Status PPOB mengikuti ketersediaan produk dari penyedia." : "Atur produk digital yang bisa dibeli dari katalog."
                : "Ubah detail, harga, dan thumbnail setiap produk."}
            </p>
          </div>
          {!stock && (
            <button
              onClick={() => { setFormError(""); setEditor({ product: null }); }}
              className="px-4 sm:px-6 py-2.5 sm:py-3 bg-yellow-400 border-2 border-black rounded-xl font-black uppercase text-xs sm:text-sm shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:bg-yellow-500 active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all flex items-center gap-2 shrink-0 w-full md:w-auto justify-center"
            >
              <Plus className="w-4 h-4 sm:w-5 sm:h-5" strokeWidth={3} /> Tambah Produk
            </button>
          )}
        </div>

        <div className="p-4 sm:p-8">
          <div className="relative mb-6 max-w-md">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 sm:w-5 sm:h-5 text-black" strokeWidth={2.5} />
            <input
              type="search"
              placeholder="Cari nama produk..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full bg-[#f4f4f0] border-2 border-black rounded-xl pl-10 sm:pl-12 pr-4 py-2.5 sm:py-3 font-bold text-sm sm:text-base placeholder:text-gray-400 focus:outline-none focus:ring-0 focus:shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] focus:-translate-y-0.5 focus:bg-white transition-all appearance-none"
            />
          </div>

          {feedback && (
            <div className="mb-6 p-3 sm:p-4 bg-cyan-100 border-2 border-black rounded-xl shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] flex items-center gap-3">
              <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" /> <p className="font-bold text-xs sm:text-sm">{feedback}</p>
            </div>
          )}

          <div className="divide-y-2 divide-black border-2 border-black rounded-xl overflow-hidden">
            {loading ? (
              <div className="p-12 text-center font-black uppercase text-gray-500 animate-pulse">Memuat produk...</div>
            ) : !visible.length ? (
              <div className="p-12 text-center font-black uppercase text-gray-500">Belum ada produk yang cocok.</div>
            ) : (
              visible.map(product => (
                <div key={product.id} className="p-3 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 hover:bg-gray-50 transition-colors bg-white">
                  <div className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1 w-full">
                    <div className="shrink-0">
                      <ProductMark type={product.product_type} image={product.image_url} className="w-10 h-10 sm:w-12 sm:h-12" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-black uppercase text-sm sm:text-lg leading-tight truncate">{product.name}</h3>
                      <p className="text-xs sm:text-sm font-bold text-gray-500 mt-0.5">
                        {productLabels[product.product_type]} · {rupiah.format(checkoutPrice(product.price, product.discount_price))}
                      </p>
                      <span className={`inline-block mt-2 px-2 py-0.5 border-2 border-black rounded-md text-[10px] font-black uppercase shadow-[1px_1px_0px_0px_rgba(0,0,0,1)] ${product.is_active ? "bg-green-300" : "bg-red-400"}`}>
                        {product.is_active ? "Tersedia" : "Nonaktif"}
                      </span>
                    </div>
                  </div>

                  <div className="flex gap-2 w-full sm:w-auto shrink-0 justify-end mt-2 sm:mt-0">
                    {stock ? (
                      category !== "ppob" && (
                        <button
                          onClick={() => availability(product)}
                          disabled={busy}
                          className={`w-full sm:w-auto flex items-center justify-center gap-2 px-3 sm:px-4 py-2 border-2 border-black rounded-xl font-black uppercase text-[10px] sm:text-xs shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all disabled:opacity-50 ${product.is_active ? "bg-white hover:bg-gray-100" : "bg-green-300 hover:bg-green-400"}`}
                        >
                          {product.is_active ? <><ToggleRight className="w-4 h-4 sm:w-5 sm:h-5 text-green-600" /> Matikan</> : <><ToggleLeft className="w-4 h-4 sm:w-5 sm:h-5" /> Aktifkan</>}
                        </button>
                      )
                    ) : (
                      <>
                        <button
                          onClick={() => { setFormError(""); setEditor({ product }); }}
                          className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 bg-white border-2 border-black rounded-xl font-black uppercase text-[10px] sm:text-xs shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:bg-gray-100 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all"
                        >
                          <Pencil className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> Edit
                        </button>
                        <button
                          onClick={() => { setFormError(""); setDeleting(product); }}
                          className="px-2.5 sm:px-3 py-2 bg-red-400 border-2 border-black rounded-xl font-black uppercase text-xs shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:bg-red-500 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all"
                        >
                          <Trash2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* ─── EDIT/ADD MODAL ─── */}
      {editor && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white border-4 border-black rounded-3xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] w-full max-w-xl flex flex-col max-h-full sm:max-h-[90vh] animate-in zoom-in-95 duration-200 overflow-hidden">
            <div className="p-4 sm:p-6 border-b-4 border-black bg-cyan-300 flex justify-between items-center shrink-0">
              <div>
                <h3 className="text-xl sm:text-2xl font-black uppercase">{row ? "Edit Produk" : "Tambah Produk"}</h3>
                <p className="text-xs sm:text-sm font-bold text-black/70 mt-1">Harga dan thumbnail tampil saat produk aktif.</p>
              </div>
              <button onClick={() => setEditor(null)} disabled={busy} className="p-1.5 sm:p-2 bg-white border-2 border-black rounded-xl shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] active:translate-y-0.5 shrink-0 ml-2">
                <X className="w-4 h-4 sm:w-5 sm:h-5" strokeWidth={3} />
              </button>
            </div>

            <form key={row?.id ?? "new"} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 sm:space-y-5" onSubmit={save}>
              {/* CUSTOM DROPDOWN JENIS AI */}
              {category === "ai" && (
                <div className="relative z-50" ref={typeDropdownRef}>
                  <label className={label}>Jenis AI</label>
                  <button
                    type="button"
                    onClick={() => setIsTypeOpen(!isTypeOpen)}
                    className={`${inputClass} flex justify-between items-center text-left`}
                  >
                    {AI_TYPES.find(t => t.value === aiType)?.label || "Pilih Jenis"}
                    <ChevronDown className={`w-4 h-4 sm:w-5 sm:h-5 transition-transform duration-200 ${isTypeOpen ? "rotate-180" : ""}`} strokeWidth={3} />
                  </button>

                  {isTypeOpen && (
                    <div className="absolute top-full left-0 mt-2 w-full bg-white border-2 border-black rounded-xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150 z-50">
                      {AI_TYPES.map((type) => (
                        <button
                          key={type.value}
                          type="button"
                          onClick={() => { setAiType(type.value); setIsTypeOpen(false); }}
                          className={`w-full text-left px-4 py-3 font-bold text-sm flex items-center justify-between border-b-2 border-black border-opacity-20 last:border-b-0 transition-colors ${
                            aiType === type.value ? "bg-yellow-300 text-black" : "text-gray-700 hover:bg-gray-100 hover:text-black"
                          }`}
                        >
                          {type.label}
                          {aiType === type.value && <Check className="w-4 h-4" strokeWidth={3} />}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div>
                <label className={label}>Nama Produk</label>
                <input name="name" defaultValue={row?.name} maxLength={120} required className={inputClass} />
              </div>

              <div>
                <label className={label}>Deskripsi</label>
                <textarea name="description" defaultValue={row?.description ?? ""} rows={2} maxLength={2000} className={`${inputClass} resize-none`} />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className={label}>Harga (Rp)</label>
                  <input name="price" type="number" min={1000} max={100000000} defaultValue={row?.price} required className={inputClass} />
                </div>
                <div>
                  <label className={label}>Harga Promo</label>
                  <input name="discountPrice" type="number" min={1000} max={100000000} defaultValue={row?.discount_price ?? ""} className={inputClass} placeholder="Opsional" />
                </div>
                <div>
                  <label className={label}>Unit per Pesanan</label>
                  <input name="units" type="number" min={1} max={10000} defaultValue={row?.unit_count ?? 1} required className={inputClass} />
                </div>
                {category === "ppob" && (
                  <div>
                    <label className={label}>SKU Penyedia</label>
                    <input name="sku" maxLength={100} defaultValue={row?.provider_sku ?? ""} className={inputClass} placeholder="Opsional" />
                  </div>
                )}
              </div>

              {/* ═══════════════════════════════════════════════════════════ */}
              {/* FIELD KHUSUS AI                                            */}
              {/* ═══════════════════════════════════════════════════════════ */}
              {category === "ai" && (
                <>
                  {/* Platform Custom Dropdown */}
                  <div className="relative z-40" ref={platformDropdownRef}>
                    <label className={label}>
                      <Globe className="inline w-4 h-4 mr-1" /> Platform
                    </label>
                    <div className="relative">
                      <input
                        name="platform"
                        value={platform}
                        onChange={(e) => {
                          setPlatform(e.target.value);
                          setIsPlatformOpen(true);
                        }}
                        onFocus={() => setIsPlatformOpen(true)}
                        placeholder="Contoh: OpenAI, Claude, Gemini, dll."
                        className={inputClass}
                        autoComplete="off"
                      />
                      <button
                        type="button"
                        onClick={() => setIsPlatformOpen(!isPlatformOpen)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1"
                      >
                        <ChevronDown className={`w-4 h-4 sm:w-5 sm:h-5 transition-transform duration-200 ${isPlatformOpen ? "rotate-180" : ""}`} strokeWidth={3} />
                      </button>
                    </div>

                    {isPlatformOpen && (
                      <div className="absolute top-full left-0 mt-2 w-full max-h-56 overflow-y-auto bg-white border-2 border-black rounded-xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] animate-in fade-in slide-in-from-top-2 duration-150 z-50">
                        {PLATFORMS.filter(p => p.toLowerCase().includes(platform.toLowerCase())).map((p) => (
                          <button
                            key={p}
                            type="button"
                            onClick={() => { setPlatform(p); setIsPlatformOpen(false); }}
                            className={`w-full text-left px-4 py-3 font-bold text-sm flex items-center gap-3 border-b-2 border-black border-opacity-20 last:border-b-0 transition-colors ${
                              platform === p ? "bg-yellow-300 text-black" : "text-gray-700 hover:bg-gray-100 hover:text-black"
                            }`}
                          >
                            {getPlatformLogo(p) && (
                              <img src={getPlatformLogo(p)!} alt={p} className="w-5 h-5 object-contain" />
                            )}
                            <span className="flex-1">{p}</span>
                            {platform === p && <Check className="w-4 h-4" strokeWidth={3} />}
                          </button>
                        ))}
                        {/* Fallback jika user mengetik platform kustom yang tidak ada di list */}
                        {PLATFORMS.filter(p => p.toLowerCase().includes(platform.toLowerCase())).length === 0 && platform.trim() !== "" && (
                          <button
                            type="button"
                            onClick={() => setIsPlatformOpen(false)}
                            className="w-full text-left px-4 py-3 font-bold text-sm bg-gray-50 hover:bg-gray-100 text-gray-500"
                          >
                            Gunakan "{platform}" (Kustom)
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Durasi */}
                  <div>
                    <label className={label}>
                      <Clock className="inline w-4 h-4 mr-1" /> Durasi / Masa Aktif
                    </label>
                    <input
                      name="duration"
                      value={duration}
                      onChange={e => setDuration(e.target.value)}
                      placeholder="Contoh: 7 hari, 30 hari, 1 bulan, 3 bulan, 1 tahun"
                      className={inputClass}
                    />
                    <p className="text-[10px] font-bold text-gray-500 mt-1">Bebas diisi, bukan dropdown.</p>
                  </div>

                  {/* Field khusus PRODUK AI (akun siap pakai) */}
                  {aiType === "ai" && (
                    <>
                      <div className="bg-blue-50 border-2 border-black rounded-xl p-3 sm:p-4">
                        <label className="flex items-center gap-2 font-black uppercase text-xs sm:text-sm mb-3">
                          <Shield className="w-4 h-4" /> Garansi
                        </label>
                        <div className="flex gap-4">
                          <label className="flex items-center gap-2 font-bold text-sm cursor-pointer">
                            <input
                              type="radio"
                              name="has_warranty"
                              checked={!hasWarranty}
                              onChange={() => setHasWarranty(false)}
                              className="w-4 h-4 accent-black"
                            />
                            Tidak
                          </label>
                          <label className="flex items-center gap-2 font-bold text-sm cursor-pointer">
                            <input
                              type="radio"
                              name="has_warranty"
                              checked={hasWarranty}
                              onChange={() => setHasWarranty(true)}
                              className="w-4 h-4 accent-black"
                            />
                            Iya
                          </label>
                        </div>
                        {hasWarranty && (
                          <div className="mt-3">
                            <label className="block text-xs font-black uppercase mb-1">Durasi Garansi</label>
                            <input
                              name="warranty_duration"
                              value={warrantyDuration}
                              onChange={e => setWarrantyDuration(e.target.value)}
                              placeholder="Contoh: 7 hari, 30 hari, 1 bulan"
                              className={inputClass}
                            />
                          </div>
                        )}
                      </div>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <label className={label}>
                            <User className="inline w-4 h-4 mr-1" /> Username
                          </label>
                          <input
                            name="username"
                            value={username}
                            onChange={e => setUsername(e.target.value)}
                            placeholder="Username akun AI"
                            className={inputClass}
                          />
                        </div>
                        <div>
                          <label className={label}>
                            <Key className="inline w-4 h-4 mr-1" /> Password
                          </label>
                          <input
                            name="password"
                            type="password"
                            value={password}
                            onChange={e => setPassword(e.target.value)}
                            placeholder="Password akun AI"
                            className={inputClass}
                          />
                        </div>
                      </div>
                    </>
                  )}

                  {/* Field khusus LANGGANAN AI (API key/token) */}
                  {aiType === "ai_subscription" && (
                    <>
                      <div className="bg-purple-50 border-2 border-black rounded-xl p-3 sm:p-4">
                        <label className={label}>
                          <Key className="inline w-4 h-4 mr-1" /> API Key / Token
                        </label>
                        <input
                          name="api_key"
                          value={apiKey}
                          onChange={e => setApiKey(e.target.value)}
                          placeholder="sk-xxxxxxxxxxxxxxxxxxxxxxxx"
                          className={inputClass}
                        />
                        <p className="text-[10px] font-bold text-gray-500 mt-2">
                          API key ini akan diberikan ke pembeli sebagai kredensial akses.
                        </p>
                      </div>

                      <div>
                        <label className={label}>
                          <Percent className="inline w-4 h-4 mr-1" /> Margin Minimal (Rp)
                        </label>
                        <input
                          name="min_margin"
                          type="number"
                          min={0}
                          value={minMargin}
                          onChange={e => setMinMargin(e.target.value)}
                          placeholder="Contoh: 5000 (keuntungan minimal per penjualan)"
                          className={inputClass}
                        />
                        <p className="text-[10px] font-bold text-gray-500 mt-1">
                          Keuntungan minimal yang ingin kamu dapatkan dari harga jual.
                        </p>
                      </div>
                    </>
                  )}
                </>
              )}

              <div>
                <label className={label}>Tautan Pengiriman (Opsional)</label>
                <input name="fileUrl" type="url" maxLength={2048} required={category === "ebook"} defaultValue={row?.file_url ?? ""} className={inputClass} placeholder="https://..." />
              </div>

              <div className="bg-[#f4f4f0] border-2 border-black rounded-xl p-3 sm:p-4 flex flex-col sm:flex-row items-center gap-3 sm:gap-4">
                <div className="shrink-0"><ProductMark type={row?.product_type ?? category} image={row?.image_url} className="w-10 h-10 sm:w-12 sm:h-12" /></div>
                <div className="flex-1 w-full min-w-0">
                  <label className="flex items-center gap-2 font-black uppercase text-xs sm:text-sm mb-2"><ImagePlus size={16} /> Thumbnail Produk</label>
                  <input name="logo" type="file" accept="image/png,image/jpeg,image/webp" className="w-full text-xs sm:text-sm font-bold file:mr-2 sm:file:mr-4 file:py-1.5 sm:file:py-2 file:px-3 sm:file:px-4 file:rounded-lg file:border-2 file:border-black file:bg-white file:text-black file:font-black file:uppercase hover:file:bg-gray-100 file:cursor-pointer" />
                  <p className="text-[10px] sm:text-xs font-bold text-gray-500 mt-2">PNG, JPG, atau WebP · maks. 1 MB</p>
                </div>
              </div>

              <label className="flex items-center gap-3 bg-white border-2 border-black p-3 sm:p-4 rounded-xl shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] cursor-pointer">
                <input name="active" type="checkbox" defaultChecked={row?.is_active ?? false} className="w-4 h-4 sm:w-5 sm:h-5 accent-black border-2 border-black cursor-pointer shrink-0" />
                <span className="font-black uppercase text-xs sm:text-sm">Tampilkan di Katalog</span>
              </label>

              {formError && (
                <div className="p-3 sm:p-4 bg-red-400 border-2 border-black rounded-xl shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] flex items-start gap-2 sm:gap-3">
                  <AlertCircle className="w-4 h-4 sm:w-5 sm:h-5 shrink-0 text-black mt-0.5" />
                  <p className="font-bold text-xs sm:text-sm text-black leading-tight">{formError}</p>
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <button type="submit" disabled={busy} className="flex-1 px-4 sm:px-6 py-2.5 sm:py-3 bg-green-400 border-2 border-black rounded-xl font-black uppercase text-xs sm:text-sm shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:bg-green-500 active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all disabled:opacity-50">
                  {busy ? "Menyimpan..." : "Simpan Produk"}
                </button>
                <button type="button" onClick={() => setEditor(null)} disabled={busy} className="flex-1 px-4 sm:px-6 py-2.5 sm:py-3 bg-white border-2 border-black rounded-xl font-black uppercase text-xs sm:text-sm shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:bg-gray-100 active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all disabled:opacity-50">
                  Batal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── DELETE CONFIRMATION MODAL ─── */}
      {deleting && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-4">
          <div className="bg-white border-4 border-black rounded-3xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] w-full max-w-sm flex flex-col animate-in zoom-in-95 duration-200 p-5 sm:p-6 text-center">
            <div className="w-14 h-14 sm:w-16 sm:h-16 bg-red-400 border-2 border-black rounded-full flex items-center justify-center mx-auto mb-4 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
              <Trash2 className="w-6 h-6 sm:w-8 sm:h-8 text-black" strokeWidth={2.5} />
            </div>
            <h3 className="text-lg sm:text-xl font-black uppercase mb-2">Hapus Produk?</h3>
            <p className="font-bold text-gray-600 text-xs sm:text-sm mb-6"><strong className="text-black">{deleting.name}</strong> akan dihapus permanen dari katalog.</p>

            {formError && <p className="text-xs font-black text-red-500 mb-4">{formError}</p>}

            <div className="flex gap-3">
              <button onClick={() => setDeleting(null)} disabled={busy} className="flex-1 px-4 py-2.5 sm:py-3 bg-white border-2 border-black rounded-xl font-black uppercase text-xs sm:text-sm shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:bg-gray-100 active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all disabled:opacity-50">Batal</button>
              <button onClick={remove} disabled={busy} className="flex-1 px-4 py-2.5 sm:py-3 bg-red-400 border-2 border-black rounded-xl font-black uppercase text-xs sm:text-sm shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:bg-red-500 active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all disabled:opacity-50">
                {busy ? "Proses..." : "Hapus"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}