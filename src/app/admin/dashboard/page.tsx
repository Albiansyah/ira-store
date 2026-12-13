"use client";

import { useEffect, useState, useMemo, useRef } from "react";
import Overview from "@/components/admin/Overview";
import ProductManager from "@/components/admin/ProductManager";
import { categoryLabels, type CatalogCategory } from "@/lib/productCategories";
import { BannerPanel, ReportsPanel, SyncPanel } from "@/components/admin/Operations";
import CatalogStudio from "@/components/admin/CatalogStudio";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { 
  ClipboardList, Package, CircleDollarSign, DatabaseZap, LogOut, Search, 
  CheckCircle2, Clock, Copy, Check, Trash2, Eye, AlertCircle, 
  TrendingUp, Lock, Unlock, X, ChevronDown
} from "lucide-react";

const adminMenus = [
  { name: "Toko", links: [["overview", "Ringkasan"], ["orders", "Pesanan"], ["finance", "Keuangan"]] },
  { name: "Operasional", links: [["catalog", "Upload logo bulk"], ["sync", "Sinkronisasi"], ["banner", "Banner"], ["reports", "Laporan pelanggan"]] },
] as const;

type ProductTab = `${CatalogCategory}-${"manage" | "create" | "availability"}`;
type AdminTab = (typeof adminMenus)[number]["links"][number][0] | ProductTab | "stock" | "stock-add";

const oldTabs: Record<string, AdminTab> = {
  emails: "gmail-manage", ebooks: "ebook-manage", templates: "template-manage",
  ai: "ai-manage", ppob: "ppob-manage", apps: "app-manage",
};
const categories = Object.keys(categoryLabels) as CatalogCategory[];

function readAdminTab(hash: string): AdminTab {
  if (Object.hasOwn(oldTabs, hash)) return oldTabs[hash];
  if (hash === "stock" || hash === "stock-add" || adminMenus.some(group => group.links.some(([id]) => id === hash))) return hash as AdminTab;
  const [category, action] = hash.split("-");
  return Object.hasOwn(categoryLabels, category) && ["manage", "create", "availability"].includes(action) ? hash as ProductTab : "overview";
}

interface OrderRow {
  id: string;
  buyer_email: string;
  buyer_phone: string;
  status: string;
  created_at: string;
  order_items?: Array<{ total_price: number }>;
}

interface OrderWithTotal extends OrderRow {
  total_price: number;
}

interface StockAccount {
  id: string;
  username: string;
  password: string;
  is_used: boolean;
  created_at: string;
}

function Toast({ message, type = "success", onClose }: any) {
  useEffect(() => {
    const timer = setTimeout(onClose, 4000);
    return () => clearTimeout(timer);
  }, [onClose]);

  return (
    <div className={`fixed top-6 right-6 z-[9999] flex items-center gap-3 px-4 sm:px-5 py-3 sm:py-4 rounded-xl border-4 border-black shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] animate-in slide-in-from-top-5 ${
      type === "success" ? "bg-green-300 text-black" : type === "error" ? "bg-red-400 text-black" : "bg-cyan-300 text-black"
    }`}>
      {type === "success" && <CheckCircle2 className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" strokeWidth={2.5} />}
      {type === "error" && <AlertCircle className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" strokeWidth={2.5} />}
      {type === "info" && <AlertCircle className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" strokeWidth={2.5} />}
      <p className="font-black uppercase text-xs sm:text-sm flex-1">{message}</p>
      <button onClick={onClose} className="ml-1 sm:ml-2 p-1 bg-white border-2 border-black rounded-lg hover:bg-gray-100 active:translate-y-0.5">
        <X className="w-3 h-3 sm:w-4 sm:h-4" strokeWidth={3} />
      </button>
    </div>
  );
}

function ConfirmModal({ isOpen, onClose, onConfirm, title, message, type = "danger" }: any) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="bg-white border-4 border-black rounded-2xl max-w-sm w-full shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] animate-in zoom-in-95 duration-200">
        <div className="p-5 sm:p-6 space-y-4 sm:space-y-6">
          <div className="flex items-start gap-3 sm:gap-4">
            <div className={`p-2 sm:p-3 rounded-xl border-2 border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] ${type === "danger" ? "bg-red-400" : "bg-yellow-400"}`}>
              <AlertCircle className="w-5 h-5 sm:w-6 sm:h-6 text-black" strokeWidth={2.5} />
            </div>
            <div className="flex-1">
              <h3 className="text-lg sm:text-xl font-black uppercase mb-1 sm:mb-2">{title}</h3>
              <p className="text-xs sm:text-sm font-bold text-gray-600 leading-relaxed">{message}</p>
            </div>
          </div>

          <div className="flex gap-2 sm:gap-3 pt-2">
            <button onClick={onClose} className="flex-1 px-3 sm:px-4 py-2 sm:py-3 bg-white border-2 border-black rounded-xl font-black uppercase text-xs sm:text-sm shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:bg-gray-50 active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all">
              Batal
            </button>
            <button onClick={() => { onConfirm(); onClose(); }} className={`flex-1 px-3 sm:px-4 py-2 sm:py-3 border-2 border-black rounded-xl font-black uppercase text-xs sm:text-sm shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:bg-opacity-80 active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all ${type === "danger" ? "bg-red-400" : "bg-green-400"}`}>
              {type === "danger" ? "Hapus" : "Konfirmasi"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const sidebar = useRef<HTMLDetailsElement>(null);
  const [openCategories, setOpenCategories] = useState<string[]>([]);
  const [stockEdit, setStockEdit] = useState<{ id: string; username: string; password: string } | null>(null);
  const [savingStockEdit, setSavingStockEdit] = useState(false);
  const [overviewStock, setOverviewStock] = useState<number | null>(null);

  useEffect(() => {
    if (activeTab !== "overview") return;
    const controller = new AbortController();
    async function countStock() {
      const { count, error } = await supabase.from("accounts_stock")
        .select("id", { count: "exact", head: true }).eq("is_used", false).abortSignal(controller.signal);
      if (!controller.signal.aborted) setOverviewStock(error ? null : count);
    }
    void countStock();
    const timer = setInterval(countStock, 30000);
    return () => { controller.abort(); clearInterval(timer); };
  }, [activeTab]);

  useEffect(() => {
    function readTab() {
      const hash = window.location.hash.slice(1);
      setActiveTab(readAdminTab(hash));
    }
    const desktop = window.matchMedia("(min-width: 900px)");
    const layoutMenu = () => { if (sidebar.current) sidebar.current.open = desktop.matches; };
    readTab();
    layoutMenu();
    desktop.addEventListener("change", layoutMenu);
    window.addEventListener("hashchange", readTab);
    return () => {
      desktop.removeEventListener("change", layoutMenu);
      window.removeEventListener("hashchange", readTab);
    };
  }, []);

  function goTo(tab: AdminTab) {
    setActiveTab(tab);
    window.location.hash = tab;
    if (sidebar.current && !window.matchMedia("(min-width: 900px)").matches) sidebar.current.open = false;
    window.scrollTo({ top: 0 });
  }

  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [loadingMaintenance, setLoadingMaintenance] = useState(false);
  const [orders, setOrders] = useState<OrderWithTotal[]>([]);
  const [stockAccounts, setStockAccounts] = useState<StockAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);

  const [orderSearchQuery, setOrderSearchQuery] = useState("");
  const [stockSearchQuery, setStockSearchQuery] = useState("");
  const [orderFilter, setOrderFilter] = useState<"all" | "pending" | "completed">("all");

  const [showAddStock, setShowAddStock] = useState(false);
  const [singleUsername, setSingleUsername] = useState("");
  const [singlePassword, setSinglePassword] = useState("");
  const [bulkStockText, setBulkStockText] = useState("");
  const [addingStock, setAddingStock] = useState(false);
  const [bulkMode, setBulkMode] = useState(false);
  const [selectedStockIds, setSelectedStockIds] = useState<string[]>([]);
  const [toast, setToast] = useState<{ message: string; type: string } | null>(null);
  const [confirmModal, setConfirmModal] = useState<any>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const showToast = (message: string, type = "success") => setToast({ message, type });

  useEffect(() => {
    const controller = new AbortController();
    void supabase.from("app_settings").select("value").eq("key", "maintenance_mode")
      .abortSignal(controller.signal).maybeSingle().then(({ data }) => {
        if (!controller.signal.aborted) setMaintenanceMode(data?.value === true);
      });
    return () => controller.abort();
  }, []);

  async function toggleMaintenance() {
    setLoadingMaintenance(true);
    const newValue = !maintenanceMode;
    try {
      const res = await fetch('/api/maintenance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newValue }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal update via API");
      setMaintenanceMode(newValue);
      showToast(newValue ? "Maintenance Mode = AKTIF" : "Maintenance Mode = MATI", newValue ? "error" : "success");
    } catch (err: any) {
      showToast("Gagal update maintenance: " + err.message, "error");
    } finally {
      setLoadingMaintenance(false);
    }
  }

  async function loadOrders(silent = false) {
    if (!silent) setLoading(true);
    const { data, error } = await supabase.from("orders").select(`
        id, buyer_email, buyer_phone, status, created_at,
        order_items ( total_price )
      `).order("created_at", { ascending: false });

    if (error) {
      if (!silent) showToast("Gagal memuat pesanan", "error");
    } else if (data) {
      const transformedOrders: OrderWithTotal[] = data.map((order: any) => ({
        ...order,
        total_price: order.order_items?.reduce((sum: number, item: any) => sum + (item.total_price || 0), 0) || 0,
      }));
      setOrders(transformedOrders);
    }
    if (!silent) setLoading(false);
  }

  useEffect(() => { loadOrders(); }, []);

  useEffect(() => {
    const channel = supabase.channel("orders-changes").on("postgres_changes", { event: "*", schema: "public", table: "orders" }, async (payload) => {
      await loadOrders(true);
      if (payload.eventType === "INSERT") showToast("Pesanan baru masuk!", "info");
      else if (payload.eventType === "UPDATE" && (payload.new as any).status === "completed") showToast("Pesanan berhasil diproses!", "success");
    }).subscribe();

    const itemsChannel = supabase.channel("order-items-changes").on("postgres_changes", { event: "*", schema: "public", table: "order_items" }, async () => {
      await loadOrders(true);
    }).subscribe();

    return () => { supabase.removeChannel(channel); supabase.removeChannel(itemsChannel); };
  }, []);

  useEffect(() => {
    const interval = setInterval(() => loadOrders(true), 30000);
    return () => clearInterval(interval);
  }, []);

  async function loadStock(silent = false) {
    const { data, error } = await supabase.from("accounts_stock").select("id, username, password, is_used, created_at").order("created_at", { ascending: false });
    if (error) { if (!silent) showToast("Gagal memuat stok", "error"); }
    else if (data) setStockAccounts(data as StockAccount[]);
  }

  useEffect(() => {
    if (activeTab === "stock" || activeTab === "stock-add") loadStock();
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== "stock" && activeTab !== "stock-add") return;
    const channel = supabase.channel("stock-changes").on("postgres_changes", { event: "*", schema: "public", table: "accounts_stock" }, (payload) => {
      if (payload.eventType === "INSERT") setStockAccounts((prev) => [payload.new as StockAccount, ...prev]);
      else if (payload.eventType === "UPDATE") setStockAccounts((prev) => prev.map((s) => (s.id === payload.new.id ? payload.new as StockAccount : s)));
      else if (payload.eventType === "DELETE") setStockAccounts((prev) => prev.filter((s) => s.id !== payload.old.id));
    }).subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [activeTab]);

  async function markPaid(orderId: string) {
    setProcessingId(orderId);
    try {
      const res = await fetch("/api/orders/mark-paid", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderId }) });
      const data = await res.json();
      if (!res.ok) showToast(`Gagal memproses order: ${data.error}`, "error");
      else showToast("Order berhasil diproses dan WA dikirim!", "success");
    } catch (err: any) {
      showToast(`Error: ${err.message || "Terjadi kesalahan"}`, "error");
    } finally { setProcessingId(null); }
  }

  async function handleAddStock() {
    if (!bulkMode) {
      if (!singleUsername.trim() || !singlePassword.trim()) return showToast("Username dan password harus diisi", "error");
      setAddingStock(true);
      try {
        const { error } = await supabase.from("accounts_stock").insert([{ username: singleUsername.trim(), password: singlePassword.trim(), is_used: false }]).select();
        if (error) showToast("Gagal menambahkan akun: " + error.message, "error");
        else {
          showToast("Berhasil menambahkan 1 akun!", "success");
          setSingleUsername(""); setSinglePassword(""); setShowAddStock(false);
          if (activeTab === "stock-add") goTo("stock");
        }
      } catch (err: any) { showToast("Error: " + err.message, "error"); } finally { setAddingStock(false); }
      return;
    }

    if (!bulkStockText.trim()) return showToast("Masukkan data akun terlebih dahulu", "error");
    setAddingStock(true);
    try {
      const accounts = bulkStockText.trim().split("\n").map((line) => {
        const parts = line.split("|");
        if (parts.length >= 2 && parts[0].trim() && parts[1].trim()) return { username: parts[0].trim(), password: parts[1].trim(), is_used: false };
        return null;
      }).filter(Boolean) as { username: string; password: string; is_used: boolean }[];

      if (accounts.length === 0) return showToast("Format tidak valid. Gunakan: username|password", "error");
      
      const { error } = await supabase.from("accounts_stock").insert(accounts).select();
      if (error) showToast("Gagal menambahkan stok: " + error.message, "error");
      else {
        showToast(`Berhasil menambahkan ${accounts.length} akun!`, "success");
        setBulkStockText(""); setShowAddStock(false);
        if (activeTab === "stock-add") goTo("stock");
      }
    } catch (err: any) { showToast("Error: " + err.message, "error"); } finally { setAddingStock(false); }
  }

  async function deleteStock(id: string) {
    setConfirmModal({
      title: "Hapus Akun?",
      message: "Akun yang dihapus tidak dapat dikembalikan. Yakin ingin melanjutkan?",
      type: "danger",
      onConfirm: async () => {
        const { data, error } = await supabase.from("accounts_stock").delete().eq("id", id).eq("is_used", false).select("id");
        if (error || !data.length) showToast("Stok gagal dihapus atau sudah terpakai", "error");
        else {
          showToast("Akun berhasil dihapus!", "success");
          setSelectedStockIds((prev) => prev.filter((sid) => sid !== id));
        }
      },
    });
  }

  const toggleStockSelection = (id: string) => setSelectedStockIds((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);

  const toggleSelectAllVisible = () => {
    const filtered = filteredStockAccounts.filter(account => !account.is_used);
    const allSelected = filtered.every((acc) => selectedStockIds.includes(acc.id));
    if (allSelected) setSelectedStockIds((prev) => prev.filter((id) => !filtered.find((a) => a.id === id)));
    else setSelectedStockIds((prev) => [...new Set([...prev, ...filtered.map((a) => a.id)])]);
  };

  async function bulkDeleteSelectedStock() {
    setConfirmModal({
      title: "Hapus Akun Terpilih?",
      message: `${selectedStockIds.length} akun akan dihapus secara permanen. Yakin ingin melanjutkan?`,
      type: "danger",
      onConfirm: async () => {
        const { data, error } = await supabase.from("accounts_stock").delete().in("id", selectedStockIds).eq("is_used", false).select("id");
        if (error) showToast("Gagal menghapus akun terpilih: " + error.message, "error");
        else { showToast(`${data.length} akun tersedia dihapus`, "success"); setSelectedStockIds([]); }
      },
    });
  }

  const pendingOrders = orders.filter((o) => o.status === "pending").length;
  const completedOrders = orders.filter((o) => o.status === "completed").length;
  const totalRevenue = orders.filter((o) => o.status === "completed").reduce((sum, o) => sum + (o.total_price || 0), 0);
  const availableStock = stockAccounts.filter((s) => !s.is_used).length;
  const usedStock = stockAccounts.filter((s) => s.is_used).length;

  const filteredOrders = useMemo(() => {
    let filtered = orders;
    if (orderFilter === "pending") filtered = filtered.filter((o) => o.status === "pending");
    else if (orderFilter === "completed") filtered = filtered.filter((o) => o.status === "completed");
    if (orderSearchQuery.trim()) {
      const query = orderSearchQuery.toLowerCase();
      filtered = filtered.filter((o) => o.buyer_email.toLowerCase().includes(query) || o.buyer_phone?.toLowerCase().includes(query) || o.id.toLowerCase().includes(query));
    }
    return filtered;
  }, [orders, orderFilter, orderSearchQuery]);

  const filteredStockAccounts = useMemo(() => {
    if (!stockSearchQuery.trim()) return stockAccounts;
    const query = stockSearchQuery.toLowerCase();
    return stockAccounts.filter((acc) => acc.username.toLowerCase().includes(query) || acc.password.toLowerCase().includes(query) || acc.id.toLowerCase().includes(query));
  }, [stockAccounts, stockSearchQuery]);

  const [categoryName, productAction] = activeTab.split("-");
  const productCategory = categories.find(category => category === categoryName);
  const stockPage = activeTab === "stock" || activeTab === "stock-add";

  useEffect(() => {
    const category = stockPage ? "gmail" : productCategory;
    if (category) setOpenCategories(current => current.includes(category) ? current : [...current, category]);
    if (activeTab === "stock-add") setShowAddStock(true);
  }, [activeTab, productCategory, stockPage]);

  async function copyToClipboard(value: string, id: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      setTimeout(() => setCopiedId(current => current === id ? null : current), 1600);
    } catch { showToast("Belum bisa menyalin", "error"); }
  }

  async function logout() {
    try {
      const result = await fetch("/api/admin/session", { method: "DELETE" });
      if (!result.ok) throw new Error();
      router.replace("/account");
    } catch { showToast("Belum berhasil keluar. Coba lagi.", "error"); }
  }

  const menuLink = (id: AdminTab, label: string) => (
    <button
      key={id}
      onClick={() => goTo(id)}
      className={`w-full text-left px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all border-2 ${
        activeTab === id
          ? "bg-black text-white border-black shadow-none translate-x-1"
          : "bg-transparent text-gray-600 border-transparent hover:bg-white hover:border-black hover:text-black hover:shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
      }`}
    >
      {label}
    </button>
  );

  return (
    <main className="min-h-screen bg-[#f4f4f0] text-black font-sans flex flex-col lg:flex-row items-start">
      
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
      {confirmModal && <ConfirmModal isOpen={!!confirmModal} onClose={() => setConfirmModal(null)} onConfirm={confirmModal.onConfirm} title={confirmModal.title} message={confirmModal.message} type={confirmModal.type} />}

      {/* ─── SIDEBAR ─── */}
      <aside className="w-full lg:w-72 lg:sticky lg:top-0 lg:h-screen bg-[#f4f4f0] lg:border-r-4 border-black overflow-y-auto shrink-0 z-40 lg:z-0">
        <details ref={sidebar} className="group">
          <summary className="lg:hidden p-4 bg-yellow-400 border-b-4 border-black font-black uppercase flex justify-between items-center cursor-pointer list-none">
            Menu Admin <ChevronDown className="group-open:rotate-180 transition-transform" />
          </summary>
          
          <nav className="p-3 sm:p-4 lg:p-6 space-y-6" aria-label="Menu admin">
            <div className="space-y-1">
              <h2 className="text-xs font-black uppercase text-gray-400 mb-3 tracking-widest px-2">{adminMenus[0].name}</h2>
              {adminMenus[0].links.map(([id, label]) => menuLink(id, label))}
            </div>

            <div className="space-y-1">
              <h2 className="text-xs font-black uppercase text-gray-400 mb-3 tracking-widest px-2">Produk</h2>
              {categories.map(category => {
                const isOpen = openCategories.includes(category);
                return (
                  <div key={category} className="mb-1">
                    <button 
                      onClick={() => setOpenCategories(prev => prev.includes(category) ? prev.filter(c => c !== category) : [...prev, category])}
                      className={`w-full text-left px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl font-bold text-xs sm:text-sm flex justify-between items-center transition-all border-2 ${
                        isOpen ? "bg-white border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]" : "bg-transparent border-transparent hover:bg-white/50"
                      }`}
                    >
                      {categoryLabels[category]} <ChevronDown size={14} className={`transition-transform ${isOpen ? "rotate-180" : ""}`} />
                    </button>
                    {isOpen && (
                      <div className="pl-3 sm:pl-4 mt-1 space-y-1 border-l-2 border-black border-dashed ml-3 sm:ml-4 py-1">
                        {menuLink(`${category}-manage`, "Kelola produk")}
                        {menuLink(`${category}-create`, "Tambah produk")}
                        {category === "gmail" ? (
                          <>
                            {menuLink("stock", "Kelola stok")}
                            {menuLink("stock-add", "Tambah stok")}
                          </>
                        ) : menuLink(`${category}-availability`, "Ketersediaan")}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="space-y-1">
              <h2 className="text-xs font-black uppercase text-gray-400 mb-3 tracking-widest px-2">{adminMenus[1].name}</h2>
              {adminMenus[1].links.map(([id, label]) => menuLink(id, label))}
            </div>

            <div className="pt-4 sm:pt-6 border-t-2 border-black border-dashed space-y-3">
              <button 
                onClick={toggleMaintenance} 
                disabled={loadingMaintenance}
                className={`w-full flex items-center gap-2 px-3 sm:px-4 py-2.5 sm:py-3 border-2 border-black rounded-xl font-black uppercase text-[10px] sm:text-xs shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all ${
                  maintenanceMode ? "bg-red-400" : "bg-green-300"
                }`}
              >
                {maintenanceMode ? <Lock size={14} /> : <Unlock size={14} />} 
                Maintenance {maintenanceMode ? "ON" : "OFF"}
              </button>
              <button onClick={logout} className="w-full flex items-center justify-center gap-2 px-3 sm:px-4 py-2.5 sm:py-3 bg-white border-2 border-black rounded-xl font-black uppercase text-[10px] sm:text-xs shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:bg-gray-50 active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all">
                <LogOut size={14} /> Keluar
              </button>
            </div>
          </nav>
        </details>
      </aside>

      {/* ─── MAIN CONTENT ─── */}
      {/* PERBAIKAN: overflow-hidden diganti menjadi overflow-x-hidden agar tidak memotong layout saat offside */}
      <div className="flex-1 w-full p-4 sm:p-6 lg:p-8 space-y-6 lg:space-y-8 overflow-x-hidden min-w-0">
        <h1 className="sr-only">{stockPage ? "Stok akun Gmail" : productCategory ? categoryLabels[productCategory] : "Admin Dashboard"}</h1>

        {activeTab === "overview" && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 w-full min-w-0">
              <div className="bg-cyan-300 border-4 border-black p-4 sm:p-6 rounded-2xl shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] flex flex-col justify-center relative overflow-hidden group">
                <div className="absolute top-0 right-0 w-16 h-16 bg-white opacity-20 rounded-bl-full" />
                <div className="flex items-center justify-between mb-3 sm:mb-4">
                  <div className="w-10 h-10 bg-white border-2 border-black rounded-xl flex items-center justify-center shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                    <ClipboardList className="w-4 h-4 sm:w-5 sm:h-5 text-black" strokeWidth={2.5} />
                  </div>
                  <TrendingUp className="w-4 h-4 sm:w-5 sm:h-5 text-black" strokeWidth={2.5} />
                </div>
                <p className="text-xs sm:text-sm font-black uppercase text-black/60 mb-1">Total Pesanan</p>
                <p className="text-2xl sm:text-4xl font-black text-black">{loading ? "..." : orders.length}</p>
              </div>

              <div className="bg-yellow-300 border-4 border-black p-4 sm:p-6 rounded-2xl shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] flex flex-col justify-center relative overflow-hidden group">
                <div className="absolute top-0 right-0 w-16 h-16 bg-white opacity-20 rounded-bl-full" />
                <div className="flex items-center justify-between mb-3 sm:mb-4">
                  <div className="w-10 h-10 bg-white border-2 border-black rounded-xl flex items-center justify-center shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                    <Package className="w-4 h-4 sm:w-5 sm:h-5 text-black" strokeWidth={2.5} />
                  </div>
                  <Clock className="w-4 h-4 sm:w-5 sm:h-5 text-black" strokeWidth={2.5} />
                </div>
                <p className="text-xs sm:text-sm font-black uppercase text-black/60 mb-1">Pending</p>
                <p className="text-2xl sm:text-4xl font-black text-black">{loading ? "..." : pendingOrders}</p>
              </div>

              <div className="bg-green-300 border-4 border-black p-4 sm:p-6 rounded-2xl shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] flex flex-col justify-center relative overflow-hidden group">
                <div className="absolute top-0 right-0 w-16 h-16 bg-white opacity-20 rounded-bl-full" />
                <div className="flex items-center justify-between mb-3 sm:mb-4">
                  <div className="w-10 h-10 bg-white border-2 border-black rounded-xl flex items-center justify-center shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                    <DatabaseZap className="w-4 h-4 sm:w-5 sm:h-5 text-black" strokeWidth={2.5} />
                  </div>
                  <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5 text-black" strokeWidth={2.5} />
                </div>
                <p className="text-xs sm:text-sm font-black uppercase text-black/60 mb-1">Stok Tersedia</p>
                <p className="text-2xl sm:text-4xl font-black text-black">{overviewStock ?? "?"}</p>
              </div>

              <div className="bg-purple-300 border-4 border-black p-4 sm:p-6 rounded-2xl shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] flex flex-col justify-center relative overflow-hidden group">
                <div className="absolute top-0 right-0 w-16 h-16 bg-white opacity-20 rounded-bl-full" />
                <div className="flex items-center justify-between mb-3 sm:mb-4">
                  <div className="w-10 h-10 bg-white border-2 border-black rounded-xl flex items-center justify-center shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                    <CircleDollarSign className="w-4 h-4 sm:w-5 sm:h-5 text-black" strokeWidth={2.5} />
                  </div>
                  <TrendingUp className="w-4 h-4 sm:w-5 sm:h-5 text-black" strokeWidth={2.5} />
                </div>
                <p className="text-xs sm:text-sm font-black uppercase text-black/60 mb-1">Pendapatan</p>
                <p className="text-lg sm:text-2xl font-black text-black">Rp {totalRevenue.toLocaleString("id-ID", { maximumFractionDigits: 0 })}</p>
              </div>
            </div>

            {/* PERBAIKAN: Menambahkan w-full dan min-w-0 agar Overview tidak offside */}
            <div className="bg-white border-4 border-black rounded-2xl p-4 sm:p-8 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] w-full min-w-0">
              <Overview orders={orders} links={
                <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 mt-4 w-full">
                  <button className="w-full sm:w-auto px-4 sm:px-5 py-2.5 bg-yellow-400 border-2 border-black font-black uppercase text-xs sm:text-sm rounded-xl shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all" onClick={() => goTo("orders")}>Lihat Pesanan</button>
                  <button className="w-full sm:w-auto px-4 sm:px-5 py-2.5 bg-white border-2 border-black font-black uppercase text-xs sm:text-sm rounded-xl shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all" onClick={() => goTo("gmail-manage")}>Kelola Gmail</button>
                </div>
              } />
            </div>
          </>
        )}

        {activeTab === "catalog" && <CatalogStudio />}
        {productCategory && <ProductManager key={activeTab} category={productCategory} add={productAction === "create"} stock={productAction === "availability"} />}
        {productCategory === "ppob" && productAction === "availability" && <button className="mt-4 px-4 sm:px-5 py-2.5 bg-white border-2 border-black font-black uppercase text-xs sm:text-sm rounded-xl shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all" onClick={() => goTo("sync")}>Buka Sinkronisasi PPOB</button>}
        {activeTab === "sync" && <SyncPanel />}
        {activeTab === "banner" && <BannerPanel />}
        {activeTab === "reports" && <ReportsPanel />}
        
        {stockPage && (
          <button className="mb-4 px-4 sm:px-5 py-2.5 bg-white border-2 border-black font-black uppercase text-xs sm:text-sm rounded-xl shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all" onClick={() => goTo("gmail-manage")}>
            Kembali ke Produk Gmail
          </button>
        )}

        {activeTab === "orders" && (
          <section className="bg-white border-4 border-black rounded-2xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] overflow-hidden">
            <div className="p-4 sm:p-8 border-b-4 border-black bg-gray-50">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
                <div>
                  <h2 className="text-xl sm:text-2xl font-black uppercase flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-3">
                    Daftar Pesanan
                    {pendingOrders > 0 && <span className="text-[10px] sm:text-xs px-2 sm:px-3 py-1 rounded-full bg-red-400 border-2 border-black text-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">{pendingOrders} Perlu Diproses</span>}
                  </h2>
                </div>
                <div className="flex items-center gap-1 sm:gap-2 bg-white border-2 border-black p-1 rounded-xl shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] w-full lg:w-auto">
                  {(["all", "pending", "completed"] as const).map(filter => (
                    <button key={filter} onClick={() => setOrderFilter(filter)} className={`flex-1 lg:flex-none px-2 sm:px-4 py-1.5 sm:py-2 rounded-lg font-black uppercase text-[10px] sm:text-xs transition-all ${orderFilter === filter ? "bg-black text-white" : "text-gray-500 hover:text-black hover:bg-gray-100"}`}>
                      {filter === "all" ? "Semua" : filter === "pending" ? "Pending" : "Selesai"}
                    </button>
                  ))}
                </div>
              </div>
              <div className="relative">
                <Search className="absolute left-3 sm:left-4 top-1/2 -translate-y-1/2 w-4 h-4 sm:w-5 sm:h-5 text-black" strokeWidth={2.5} />
                <input type="text" placeholder="Cari email, nomor WA, atau ID..." value={orderSearchQuery} onChange={(e) => setOrderSearchQuery(e.target.value)} className="w-full bg-white border-2 border-black rounded-xl pl-9 sm:pl-12 pr-8 sm:pr-10 py-2.5 sm:py-3 font-bold text-xs sm:text-sm focus:outline-none focus:ring-0 focus:shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] focus:-translate-y-0.5 transition-all" />
                {orderSearchQuery && <button onClick={() => setOrderSearchQuery("")} className="absolute right-3 sm:right-4 top-1/2 -translate-y-1/2 p-1 hover:bg-gray-100 rounded-md"><X className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={3} /></button>}
              </div>
            </div>

            {loading ? (
              <div className="p-4 sm:p-6 space-y-4">{[1,2,3].map(i => <div key={i} className="h-24 bg-gray-100 border-2 border-black rounded-xl animate-pulse" />)}</div>
            ) : filteredOrders.length === 0 ? (
              <div className="text-center py-16 sm:py-20"><Search className="w-10 h-10 sm:w-12 sm:h-12 mx-auto mb-4 text-gray-300" /><p className="font-black uppercase text-gray-500 text-sm sm:text-base">Tidak ada pesanan ditemukan</p></div>
            ) : (
              <div className="divide-y-4 divide-black">
                {filteredOrders.map((order) => (
                  <div key={order.id} className="p-4 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-gray-50 transition-colors">
                    <div className="space-y-1.5 sm:space-y-2">
                      <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
                        <p className="font-black text-sm sm:text-lg">{order.buyer_email}</p>
                        <span className={`px-2 sm:px-3 py-0.5 sm:py-1 text-[10px] sm:text-xs font-black uppercase border-2 border-black rounded-lg shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] ${order.status === "pending" ? "bg-yellow-300" : "bg-green-300"}`}>{order.status === "pending" ? "Pending" : "Selesai"}</span>
                      </div>
                      <p className="text-xs sm:text-sm font-bold text-gray-500 font-mono">WA: {order.buyer_phone || "-"}</p>
                      <p className="text-base sm:text-lg font-black text-brand">Rp {(order.total_price || 0).toLocaleString("id-ID")}</p>
                      <p className="text-[10px] sm:text-xs font-bold text-gray-400">{new Date(order.created_at).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })}</p>
                    </div>
                    <div className="flex items-center gap-2 sm:gap-3 w-full md:w-auto mt-2 md:mt-0">
                      <button onClick={() => router.push(`/admin/orders/${order.id}`)} className="flex-1 md:flex-none flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-5 py-2 sm:py-2.5 bg-white border-2 border-black font-black uppercase text-[10px] sm:text-sm rounded-xl shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:bg-gray-50 active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all">
                        <Eye className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> Detail
                      </button>
                      {(order.status === "pending" || order.status === "paid") && (
                        <button onClick={() => markPaid(order.id)} disabled={processingId === order.id} className="flex-1 md:flex-none flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-5 py-2 sm:py-2.5 bg-yellow-400 border-2 border-black font-black uppercase text-[10px] sm:text-sm rounded-xl shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:bg-yellow-500 active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all disabled:opacity-50">
                          {processingId === order.id ? "Proses..." : <><CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> Verifikasi</>}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {stockPage && stockEdit && (
          <form id="stock-edit" className="bg-white border-4 border-black rounded-2xl p-4 sm:p-8 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] space-y-4 sm:space-y-5" onSubmit={async event => {
            event.preventDefault(); setSavingStockEdit(true);
            try {
              const { data, error } = await supabase.from("accounts_stock").update({ username: stockEdit.username.trim(), password: stockEdit.password.trim() }).eq("id", stockEdit.id).eq("is_used", false).select("id").maybeSingle();
              if (error || !data) return showToast("Stok gagal diubah atau sudah terpakai", "error");
              setStockEdit(null); await loadStock(true); showToast("Stok akun diperbarui", "success");
            } finally { setSavingStockEdit(false); }
          }}>
            <h2 className="text-xl sm:text-2xl font-black uppercase">Edit Stok Akun Gmail</h2>
            <div><label className="block text-xs sm:text-sm font-black uppercase mb-2">Username</label><input className="w-full bg-[#f4f4f0] border-2 border-black rounded-xl px-3 sm:px-4 py-2.5 sm:py-3 font-bold text-sm sm:text-base focus:shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] focus:-translate-y-0.5 focus:bg-white transition-all" required value={stockEdit.username} onChange={event => setStockEdit({ ...stockEdit, username: event.target.value })} /></div>
            <div><label className="block text-xs sm:text-sm font-black uppercase mb-2">Password</label><input className="w-full bg-[#f4f4f0] border-2 border-black rounded-xl px-3 sm:px-4 py-2.5 sm:py-3 font-bold text-sm sm:text-base focus:shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] focus:-translate-y-0.5 focus:bg-white transition-all" type="text" required value={stockEdit.password} onChange={event => setStockEdit({ ...stockEdit, password: event.target.value })} /></div>
            <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
              <button className="w-full sm:w-auto px-4 sm:px-6 py-2.5 sm:py-3 bg-yellow-400 border-2 border-black rounded-xl font-black uppercase text-xs sm:text-sm shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all" disabled={savingStockEdit || !stockEdit.username.trim() || !stockEdit.password.trim()}>Simpan</button>
              <button className="w-full sm:w-auto px-4 sm:px-6 py-2.5 sm:py-3 bg-white border-2 border-black rounded-xl font-black uppercase text-xs sm:text-sm shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all" type="button" onClick={() => setStockEdit(null)}>Batal</button>
            </div>
          </form>
        )}

        {stockPage && (
          <section className="space-y-4 sm:space-y-6">
            <div className="bg-white border-4 border-black rounded-2xl p-4 sm:p-8 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <h2 className="text-xl sm:text-2xl font-black uppercase mb-1 sm:mb-2">Manajemen Stok Akun</h2>
                <p className="font-bold text-gray-500 text-xs sm:text-sm">{availableStock} tersedia · {usedStock} terpakai</p>
              </div>
              <button onClick={() => setShowAddStock(true)} className="w-full sm:w-auto px-4 sm:px-6 py-2.5 sm:py-3 bg-yellow-400 border-2 border-black rounded-xl font-black uppercase text-xs sm:text-sm shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:bg-yellow-500 active:translate-x-[4px] active:translate-y-[4px] active:shadow-none transition-all flex items-center justify-center gap-2">
                <DatabaseZap className="w-4 h-4 sm:w-5 sm:h-5" /> Tambah Stok
              </button>
            </div>

            <div className="relative">
              <Search className="absolute left-3 sm:left-4 top-1/2 -translate-y-1/2 w-4 h-4 sm:w-5 sm:h-5 text-black" strokeWidth={2.5} />
              <input type="text" placeholder="Cari username, password, atau ID..." value={stockSearchQuery} onChange={(e) => setStockSearchQuery(e.target.value)} className="w-full bg-white border-2 border-black rounded-xl pl-9 sm:pl-12 pr-8 sm:pr-10 py-2.5 sm:py-3 font-bold text-xs sm:text-sm focus:outline-none focus:ring-0 focus:shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] focus:-translate-y-0.5 transition-all" />
              {stockSearchQuery && <button onClick={() => setStockSearchQuery("")} className="absolute right-3 sm:right-4 top-1/2 -translate-y-1/2 p-1 hover:bg-gray-100 rounded-md"><X className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={3} /></button>}
            </div>

            {selectedStockIds.length > 0 && (
              <div className="bg-yellow-300 border-2 border-black rounded-xl p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                <p className="font-black uppercase text-xs sm:text-sm flex items-center gap-2"><AlertCircle className="w-4 h-4 sm:w-5 sm:h-5" /> {selectedStockIds.length} akun dipilih</p>
                <div className="flex gap-2">
                  <button onClick={bulkDeleteSelectedStock} className="flex-1 sm:flex-none px-3 sm:px-4 py-1.5 sm:py-2 bg-red-400 border-2 border-black rounded-lg font-black uppercase text-[10px] sm:text-xs shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:bg-red-500 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all"><Trash2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 inline mr-1" /> Hapus</button>
                  <button onClick={() => setSelectedStockIds([])} className="flex-1 sm:flex-none px-3 sm:px-4 py-1.5 sm:py-2 bg-white border-2 border-black rounded-lg font-black uppercase text-[10px] sm:text-xs shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all">Batal</button>
                </div>
              </div>
            )}

            <div className="bg-white border-4 border-black rounded-2xl shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] overflow-hidden">
              <div className="p-3 sm:p-4 bg-gray-50 border-b-4 border-black flex justify-between items-center">
                <h3 className="font-black uppercase text-sm sm:text-base">Daftar Akun</h3>
                <span className="text-[10px] sm:text-xs font-bold text-gray-500">{filteredStockAccounts.length} dari {stockAccounts.length}</span>
              </div>
              
              {filteredStockAccounts.length > 0 && (
                <div className="hidden md:flex items-center px-4 sm:px-6 py-2 sm:py-3 bg-gray-100 border-b-2 border-black font-black uppercase text-[10px] sm:text-xs">
                  <div className="w-8 sm:w-10"><input type="checkbox" className="w-3.5 h-3.5 sm:w-4 sm:h-4 accent-black cursor-pointer border-2 border-black" checked={filteredStockAccounts.filter(acc => !acc.is_used).every((acc) => selectedStockIds.includes(acc.id))} onChange={toggleSelectAllVisible} /></div>
                  <div className="flex-1">Kredensial Akun</div>
                  <div className="w-24 sm:w-32 text-center">Status</div>
                  <div className="w-24 sm:w-32 text-right">Aksi</div>
                </div>
              )}

              <div className="divide-y-2 divide-black max-h-[600px] overflow-y-auto">
                {filteredStockAccounts.length === 0 ? (
                  <div className="p-8 sm:p-12 text-center text-gray-500 font-black uppercase text-xs sm:text-sm">Tidak ada akun ditemukan</div>
                ) : (
                  filteredStockAccounts.map((acc) => (
                    <div key={acc.id} className="p-3 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4 hover:bg-gray-50 transition-colors">
                      <div className="flex items-start md:items-center gap-3 sm:gap-4 flex-1 min-w-0">
                        <input type="checkbox" className="w-4 h-4 sm:w-5 sm:h-5 accent-black cursor-pointer border-2 border-black mt-1 md:mt-0 shrink-0" checked={selectedStockIds.includes(acc.id)} disabled={acc.is_used} onChange={() => toggleStockSelection(acc.id)} />
                        <div className="space-y-1 min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className="font-mono font-bold text-xs sm:text-sm truncate">{acc.username}</p>
                            <button onClick={() => copyToClipboard(acc.username, `user-${acc.id}`)} className="p-1 hover:bg-gray-200 rounded-md shrink-0">{copiedId === `user-${acc.id}` ? <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-green-600" /> : <Copy className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-gray-400" />}</button>
                          </div>
                          <div className="flex items-center gap-2">
                            <p className="font-mono text-[10px] sm:text-sm text-gray-500 truncate">{acc.password}</p>
                            <button onClick={() => copyToClipboard(acc.password, `pass-${acc.id}`)} className="p-1 hover:bg-gray-200 rounded-md shrink-0">{copiedId === `pass-${acc.id}` ? <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-green-600" /> : <Copy className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-gray-400" />}</button>
                          </div>
                          <p className="text-[10px] sm:text-xs font-bold text-gray-400">{new Date(acc.created_at).toLocaleDateString("id-ID", { dateStyle: "medium" })}</p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between md:justify-end gap-2 sm:gap-3 w-full md:w-auto mt-1 md:mt-0 pl-7 md:pl-0">
                        <span className={`px-2 sm:px-3 py-0.5 sm:py-1 rounded-lg text-[10px] sm:text-xs font-black uppercase border-2 border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] ${acc.is_used ? "bg-gray-300 text-gray-600" : "bg-green-300 text-black"}`}>
                          {acc.is_used ? "Terpakai" : "Tersedia"}
                        </span>
                        {!acc.is_used && (
                          <div className="flex gap-2">
                            <button onClick={() => { setStockEdit({ id: acc.id, username: acc.username, password: acc.password }); requestAnimationFrame(() => document.getElementById("stock-edit")?.scrollIntoView({ block: "start" })); }} className="px-2.5 sm:px-3 py-1.5 bg-white border-2 border-black rounded-lg font-black uppercase text-[10px] sm:text-xs shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:bg-gray-100 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none">Edit</button>
                            <button onClick={() => deleteStock(acc.id)} className="px-2 sm:px-3 py-1.5 bg-red-400 border-2 border-black rounded-lg font-black uppercase text-xs shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:bg-red-500 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"><Trash2 className="w-3 h-3 sm:w-3.5 sm:h-3.5" /></button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>
        )}

        {activeTab === "finance" && (
          <section className="space-y-4 sm:space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
              <div className="bg-white border-4 border-black rounded-2xl p-4 sm:p-8 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]">
                <h3 className="text-base sm:text-lg font-black uppercase mb-4 sm:mb-6 flex items-center gap-2"><CircleDollarSign className="w-4 h-4 sm:w-5 sm:h-5" /> Ringkasan Keuangan</h3>
                <div className="space-y-3 sm:space-y-4">
                  <div className="flex justify-between items-center p-3 sm:p-4 bg-[#f4f4f0] border-2 border-black rounded-xl font-black">
                    <span className="text-xs sm:text-sm uppercase text-gray-500">Total Pendapatan</span>
                    <span className="text-sm sm:text-xl text-brand">Rp {totalRevenue.toLocaleString("id-ID")}</span>
                  </div>
                  <div className="flex justify-between items-center p-3 sm:p-4 bg-[#f4f4f0] border-2 border-black rounded-xl font-black">
                    <span className="text-xs sm:text-sm uppercase text-gray-500">Pesanan Selesai</span>
                    <span className="text-sm sm:text-xl">{completedOrders}</span>
                  </div>
                  <div className="flex justify-between items-center p-3 sm:p-4 bg-[#f4f4f0] border-2 border-black rounded-xl font-black">
                    <span className="text-xs sm:text-sm uppercase text-gray-500">Rata-rata / Order</span>
                    <span className="text-sm sm:text-xl">Rp {completedOrders > 0 ? Math.round(totalRevenue / completedOrders).toLocaleString("id-ID") : "0"}</span>
                  </div>
                </div>
              </div>

              <div className="bg-white border-4 border-black rounded-2xl p-4 sm:p-8 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]">
                <h3 className="text-base sm:text-lg font-black uppercase mb-4 sm:mb-6 flex items-center gap-2"><ClipboardList className="w-4 h-4 sm:w-5 sm:h-5" /> Status Pesanan</h3>
                <div className="space-y-3 sm:space-y-4">
                  <div className="flex justify-between items-center p-3 sm:p-4 bg-yellow-100 border-2 border-black rounded-xl font-black">
                    <span className="text-xs sm:text-sm uppercase text-gray-600 flex items-center gap-2"><Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> Pending</span>
                    <span className="text-sm sm:text-xl">{pendingOrders}</span>
                  </div>
                  <div className="flex justify-between items-center p-3 sm:p-4 bg-green-100 border-2 border-black rounded-xl font-black">
                    <span className="text-xs sm:text-sm uppercase text-gray-600 flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> Selesai</span>
                    <span className="text-sm sm:text-xl">{completedOrders}</span>
                  </div>
                  <div className="flex justify-between items-center p-3 sm:p-4 bg-cyan-100 border-2 border-black rounded-xl font-black">
                    <span className="text-xs sm:text-sm uppercase text-gray-600">Total</span>
                    <span className="text-sm sm:text-xl">{orders.length}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white border-4 border-black rounded-2xl shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] overflow-hidden">
              <div className="p-3 sm:p-4 bg-gray-50 border-b-4 border-black"><h3 className="font-black uppercase text-sm sm:text-base">Riwayat Transaksi Selesai</h3></div>
              <div className="divide-y-2 divide-black max-h-[500px] overflow-y-auto">
                {orders.filter((o) => o.status === "completed").map((order) => (
                  <div key={order.id} className="p-3 sm:p-5 flex justify-between items-center hover:bg-gray-50">
                    <div className="min-w-0 pr-2">
                      <p className="font-black text-xs sm:text-sm truncate">{order.buyer_email}</p>
                      <p className="text-[10px] sm:text-xs font-bold text-gray-400">{new Date(order.created_at).toLocaleDateString("id-ID")}</p>
                    </div>
                    <p className="font-black text-brand text-xs sm:text-base whitespace-nowrap">+ Rp {(order.total_price || 0).toLocaleString("id-ID")}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}
      </div>

      {/* ─── ADD STOCK MODAL (FIXED OFFSIDE & SIZING) ─── */}
      {showAddStock && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white border-4 border-black rounded-3xl max-w-2xl w-full shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] animate-in zoom-in-95 duration-200 flex flex-col max-h-[90dvh] overflow-hidden">
            
            <div className="p-4 sm:p-6 border-b-4 border-black flex justify-between items-center bg-yellow-300 shrink-0">
              <div>
                <h3 className="text-xl sm:text-2xl font-black uppercase flex items-center gap-2"><DatabaseZap className="w-5 h-5 sm:w-6 sm:h-6" /> Tambah Stok</h3>
                <p className="text-xs sm:text-sm font-bold text-black/70 mt-1">Tambahkan akun baru ke database</p>
              </div>
              <button onClick={() => { setShowAddStock(false); if (activeTab === "stock-add") goTo("stock"); setSingleUsername(""); setSinglePassword(""); setBulkStockText(""); setBulkMode(false); }} className="p-1.5 sm:p-2 bg-white border-2 border-black rounded-xl shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] active:translate-y-0.5 shrink-0 ml-2"><X className="w-4 h-4 sm:w-5 sm:h-5" strokeWidth={3} /></button>
            </div>

            <div className="p-3 sm:p-4 border-b-2 border-black flex gap-2 sm:gap-3 bg-gray-50 shrink-0">
              <button onClick={() => setBulkMode(false)} className={`flex-1 py-2 sm:py-3 rounded-xl font-black uppercase text-xs sm:text-sm border-2 border-black transition-all ${!bulkMode ? "bg-black text-white shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] -translate-y-0.5" : "bg-white hover:bg-gray-100"}`}>Tambah 1 Akun</button>
              <button onClick={() => setBulkMode(true)} className={`flex-1 py-2 sm:py-3 rounded-xl font-black uppercase text-xs sm:text-sm border-2 border-black transition-all ${bulkMode ? "bg-black text-white shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] -translate-y-0.5" : "bg-white hover:bg-gray-100"}`}>Bulk Import</button>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto flex-1">
              {!bulkMode ? (
                <div className="space-y-4 sm:space-y-5">
                  <div><label className="block text-xs sm:text-sm font-black uppercase mb-2">Username / Email</label><input type="text" value={singleUsername} onChange={(e) => setSingleUsername(e.target.value)} placeholder="contoh@gmail.com" className="w-full bg-[#f4f4f0] border-2 border-black rounded-xl px-3 sm:px-4 py-2.5 sm:py-3 font-bold text-sm sm:text-base focus:shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] focus:-translate-y-0.5 focus:bg-white transition-all" /></div>
                  <div><label className="block text-xs sm:text-sm font-black uppercase mb-2">Password</label><input type="text" value={singlePassword} onChange={(e) => setSinglePassword(e.target.value)} placeholder="password123" className="w-full bg-[#f4f4f0] border-2 border-black rounded-xl px-3 sm:px-4 py-2.5 sm:py-3 font-bold text-sm sm:text-base focus:shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] focus:-translate-y-0.5 focus:bg-white transition-all" /></div>
                  <div className="bg-cyan-100 border-2 border-black rounded-xl p-3 sm:p-4 flex gap-2 sm:gap-3"><AlertCircle className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" /><p className="text-[10px] sm:text-xs font-bold text-black/80">Gunakan password yang unik untuk setiap akun.</p></div>
                </div>
              ) : (
                <div className="space-y-4 sm:space-y-5">
                  <div className="flex flex-col md:flex-row gap-4 sm:gap-5">
                    <div className="md:w-56 shrink-0 bg-[#f4f4f0] border-2 border-black rounded-xl p-3 sm:p-4 space-y-3">
                      <div><p className="text-[10px] sm:text-xs font-black uppercase mb-1 sm:mb-2">Format</p><code className="text-[10px] sm:text-sm font-bold bg-white px-2 py-1 border border-black rounded block text-center">username|password</code></div>
                      <div><p className="text-[10px] sm:text-xs font-black uppercase mb-1 sm:mb-2">Contoh</p><pre className="text-[10px] sm:text-xs font-bold bg-white p-2 border border-black rounded whitespace-pre-wrap">akun1@gmail.com|pass123{"\n"}akun2@gmail.com|pass456</pre></div>
                    </div>
                    <div className="flex-1"><textarea value={bulkStockText} onChange={(e) => setBulkStockText(e.target.value)} placeholder="contoh@gmail.com|password123&#10;akun2@gmail.com|pass456" className="w-full h-40 md:h-64 bg-[#f4f4f0] border-2 border-black rounded-xl p-3 sm:p-4 font-mono text-xs sm:text-sm font-bold focus:shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] focus:-translate-y-0.5 focus:bg-white transition-all resize-none" /></div>
                  </div>
                </div>
              )}
            </div>

            <div className="p-3 sm:p-6 border-t-4 border-black flex justify-end gap-2 sm:gap-3 bg-gray-50 shrink-0">
              <button onClick={() => { setShowAddStock(false); if (activeTab === "stock-add") goTo("stock"); setSingleUsername(""); setSinglePassword(""); setBulkStockText(""); setBulkMode(false); }} disabled={addingStock} className="flex-1 sm:flex-none px-4 sm:px-6 py-2.5 sm:py-3 bg-white border-2 border-black rounded-xl font-black uppercase text-xs sm:text-sm shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:bg-gray-100 active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all disabled:opacity-50">Batal</button>
              <button onClick={handleAddStock} disabled={addingStock || (!bulkMode && (!singleUsername.trim() || !singlePassword.trim())) || (bulkMode && !bulkStockText.trim())} className="flex-1 sm:flex-none px-6 sm:px-8 py-2.5 sm:py-3 bg-green-400 border-2 border-black rounded-xl font-black uppercase text-xs sm:text-sm shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:bg-green-500 active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all disabled:opacity-50 flex items-center justify-center gap-2">
                {addingStock ? "Menyimpan..." : <><CheckCircle2 className="w-4 h-4" /> Simpan</>}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}