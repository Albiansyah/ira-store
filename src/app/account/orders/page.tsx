"use client";

import { useEffect, useState } from "react";
import { accountFetch } from "@/lib/accountClient";
import { Copy, Check, Download, PackageOpen, ShieldAlert, Key, User } from "lucide-react";
import Link from "next/link";

type Delivery = {
  id: string;
  delivery_type: "account" | "api_key" | "file" | "text";
  username: string | null;
  password: string | null;
  api_key: string | null;
  file_url: string | null;
  text_content: string | null;
  expires_at: string | null;
};

type OrderItem = {
  id: string;
  product_name: string;
  quantity: number;
  total_price: number;
  deliveries: Delivery[];
  target_data?: string | null;
  provider_sku_snapshot?: string | null;
  provider_nickname?: string | null;
  provider_status?: string | null;
  provider_review?: string | null;
  provider_message?: string | null;
  smm_order_jobs?: { status: string; remains: number | null; message: string | null } | null;
};

type Order = {
  id: string;
  status: string;
  created_at: string;
  items: OrderItem[];
};

export default function CustomerOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    async function fetchOrders() {
      try {
        const response = await accountFetch("/api/account/orders", { signal: controller.signal });
        if (!response.ok) throw new Error("Pesanan belum bisa dimuat");
        const data = await response.json();
        if (controller.signal.aborted) return;
        setOrders(data.map((order: any) => ({
          ...order,
          items: order.order_items.map((item: any) => ({
            ...item,
            product_name: item.products?.name ?? "Produk",
            deliveries: item.order_deliveries ?? [],
          })),
        })));
        setLoadError(false);
      } catch {
        if (!controller.signal.aborted) setLoadError(true);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void fetchOrders();
    const timer = setInterval(fetchOrders, 15000);
    return () => { controller.abort(); clearInterval(timer); };
  }, [retry]);

  const handleCopy = (text: string, id: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-[#f4f4f0] flex items-center justify-center">
        <div className="font-black text-xl uppercase animate-pulse">Memuat Pesanan...</div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f4f4f0] py-8 px-4 sm:px-8">
      <div className="max-w-4xl mx-auto space-y-6">
        
        {/* Header Section */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between bg-white border-4 border-black p-6 rounded-2xl shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight">Pesanan Saya</h1>
            <p className="font-bold text-gray-500 text-sm mt-1">Akses produk dan riwayat pembelian kamu di sini.</p>
          </div>
          <Link 
            href="/account" 
            className="w-full sm:w-auto text-center bg-yellow-400 border-2 border-black px-4 py-2.5 font-black uppercase text-sm shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:bg-yellow-500 active:translate-y-1 active:shadow-none transition-all"
          >
            Kembali ke Akun
          </Link>
        </div>

        {/* List Orders */}
        {loadError ? (
          <div role="alert" className="bg-white border-2 border-black p-6 rounded-xl">
            <p>Pesanan belum bisa dimuat.</p>
            <button className="font-bold underline" onClick={() => setRetry(retry + 1)}>Coba Lagi</button>
          </div>
        ) : orders.length === 0 ? (
          <div className="bg-white border-4 border-black p-12 rounded-2xl shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] text-center">
            <PackageOpen size={48} className="mx-auto mb-4 text-gray-400" strokeWidth={1.5} />
            <h2 className="text-xl font-black uppercase mb-2">Belum Ada Pesanan</h2>
            <p className="font-bold text-gray-500 mb-6">Kamu belum pernah berbelanja di sini.</p>
            <Link 
              href="/" 
              className="inline-block bg-green-400 border-2 border-black px-6 py-3 font-black uppercase shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:bg-green-500 active:translate-y-1 active:shadow-none transition-all"
            >
              Mulai Belanja
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            {orders.map((order) => (
              <div key={order.id} className="bg-white border-4 border-black rounded-2xl shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] overflow-hidden">
                
                {/* Order Header */}
                <div className="bg-gray-100 border-b-4 border-black p-4 flex flex-wrap justify-between items-center gap-2">
                  <div>
                    <span className="font-black text-lg uppercase">Pesanan #{order.id.slice(0, 8)}</span>
                    <p className="text-sm font-bold text-gray-500">
                      {new Date(order.created_at).toLocaleDateString('id-ID', { dateStyle: 'long' })}
                    </p>
                  </div>
                  <span className={`px-3 py-1 border-2 border-black font-black uppercase text-xs shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] ${order.status === 'completed' ? 'bg-green-300' : 'bg-yellow-300'}`}>
                    {{ pending: "Menunggu pembayaran", paid: "Lunas · menyiapkan produk", completed: "Selesai", cancelled: "Dibatalkan", expired: "Kedaluwarsa", failed: "Gagal" }[order.status] ?? order.status}
                  </span>
                </div>

                <div className="px-4 pt-4 flex flex-wrap gap-4 text-sm font-bold">
                  <button onClick={() => handleCopy(order.id, order.id)} className="underline">
                    {copiedId === order.id ? "Kode tersalin" : "Salin kode transaksi"}
                  </button>
                  <Link href={`/status?order=${encodeURIComponent(order.id)}`} className="underline">Cek status pembayaran</Link>
                </div>
                {/* Order Items */}
                <div className="p-4 sm:p-6 space-y-6">
                  {order.items.map((item) => (
                    <div key={item.id} className="border-2 border-black rounded-xl p-4 bg-gray-50 relative">
                      
                      {/* Product Info */}
                      <div className="flex justify-between items-start mb-4 border-b-2 border-black border-dashed pb-4">
                        <div>
                          <h3 className="font-black text-lg uppercase leading-tight">{item.product_name}</h3>
                          <p className="font-bold text-gray-500 text-sm mt-1">Kuantitas: {item.quantity}</p>
                        </div>
                        <span className="font-black text-lg bg-white px-2 py-1 border-2 border-black rounded-lg shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                          Rp {item.total_price.toLocaleString('id-ID')}
                        </span>
                      </div>

                      {item.smm_order_jobs && (
                        <div className="mb-4 rounded-lg border border-black p-3 text-sm">
                          <p className="break-all">Tautan: <strong>{item.target_data}</strong></p>
                          <p className="font-bold">{{
                            queued: order.status === "paid" ? "Lunas ? menunggu antrean IndoSMM" : "Menunggu pembayaran",
                            submitting: "Mengirim ke IndoSMM", processing: "Diproses IndoSMM", completed: "Berhasil",
                            partial: "Terkirim sebagian", failed: "Gagal", review: "Perlu pemeriksaan admin",
                          }[item.smm_order_jobs.status] ?? item.smm_order_jobs.status}</p>
                          {item.smm_order_jobs.remains !== null && <p>Sisa pengiriman: {item.smm_order_jobs.remains.toLocaleString("id-ID")}</p>}
                        </div>
                      )}

                      {!item.smm_order_jobs && (item.provider_sku_snapshot || item.target_data) && (
                        <div className="mb-4 rounded-lg border border-black p-3 text-sm">
                          <p className="break-words">Tujuan: <strong>{item.target_data}</strong>{item.provider_nickname ? ` ? ${item.provider_nickname}` : ""}</p>
                          <p className="font-bold">
                            {item.provider_review ? "Perlu bantuan" : item.provider_status === "Sukses" ? "Berhasil dikirim"
                              : order.status === "paid" ? "Lunas ? menunggu penyedia" : "Menunggu pembayaran"}
                          </p>
                          {item.provider_review && <Link href="/#tanya" className="underline">Hubungi bantuan</Link>}
                        </div>
                      )}

                      {/* AREA PENGIRIMAN PRODUK (DELIVERIES) */}
                      {item.deliveries && item.deliveries.length > 0 ? (
                        <div className="space-y-3">
                          <h4 className="font-black uppercase text-sm flex items-center gap-2 mb-2">
                            <ShieldAlert size={16} className="text-green-600" /> Data Akses Produk
                          </h4>
                          
                          {item.deliveries.map((delivery, index) => (
                            <div key={delivery.id} className="bg-white border-2 border-black rounded-lg p-3 sm:p-4 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                              
                              {/* Label Akses jika lebih dari 1 */}
                              {item.deliveries.length > 1 && (
                                <div className="mb-2 text-xs font-black uppercase text-gray-500 bg-gray-200 inline-block px-2 py-0.5 border border-gray-400 rounded">
                                  Akses #{index + 1}
                                </div>
                              )}

                              {/* Tipe: Account (Username & Password) */}
                              {delivery.delivery_type === 'account' && (
                                <div className="space-y-3">
                                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#f4f4f0] p-3 rounded-lg border-2 border-black">
                                    <div className="flex items-center gap-2 min-w-0">
                                      <User size={16} className="text-gray-500 shrink-0" />
                                      <span className="font-bold text-sm shrink-0">Username:</span>
                                      <code className="font-mono font-bold bg-white px-2 py-0.5 border border-black rounded truncate">{delivery.username}</code>
                                    </div>
                                    <button 
                                      onClick={() => handleCopy(delivery.username!, delivery.id + '-user')} 
                                      className="bg-white border-2 border-black px-3 py-1 text-xs font-black uppercase hover:bg-gray-100 flex items-center justify-center gap-1 shrink-0 active:translate-y-0.5 active:shadow-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] transition-all"
                                    >
                                      {copiedId === delivery.id + '-user' ? <><Check size={14} /> Tersalin</> : <><Copy size={14} /> Copy</>}
                                    </button>
                                  </div>
                                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#f4f4f0] p-3 rounded-lg border-2 border-black">
                                    <div className="flex items-center gap-2 min-w-0">
                                      <Key size={16} className="text-gray-500 shrink-0" />
                                      <span className="font-bold text-sm shrink-0">Password:</span>
                                      <code className="font-mono font-bold bg-white px-2 py-0.5 border border-black rounded truncate">{delivery.password}</code>
                                    </div>
                                    <button 
                                      onClick={() => handleCopy(delivery.password!, delivery.id + '-pass')} 
                                      className="bg-white border-2 border-black px-3 py-1 text-xs font-black uppercase hover:bg-gray-100 flex items-center justify-center gap-1 shrink-0 active:translate-y-0.5 active:shadow-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] transition-all"
                                    >
                                      {copiedId === delivery.id + '-pass' ? <><Check size={14} /> Tersalin</> : <><Copy size={14} /> Copy</>}
                                    </button>
                                  </div>
                                </div>
                              )}

                              {/* Tipe: API Key */}
                              {delivery.delivery_type === 'api_key' && (
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-purple-50 p-3 rounded-lg border-2 border-black">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <Key size={16} className="text-gray-500 shrink-0" />
                                    <span className="font-bold text-sm shrink-0">API Key:</span>
                                    <code className="font-mono font-bold text-sm bg-white px-2 py-0.5 border border-black rounded truncate">{delivery.api_key}</code>
                                  </div>
                                  <button 
                                    onClick={() => handleCopy(delivery.api_key!, delivery.id + '-api')} 
                                    className="bg-white border-2 border-black px-3 py-1 text-xs font-black uppercase hover:bg-gray-100 flex items-center justify-center gap-1 shrink-0 active:translate-y-0.5 active:shadow-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] transition-all"
                                  >
                                    {copiedId === delivery.id + '-api' ? <><Check size={14} /> Tersalin</> : <><Copy size={14} /> Copy API Key</>}
                                  </button>
                                </div>
                              )}

                              {/* Tipe: File */}
                              {delivery.delivery_type === 'file' && delivery.file_url && (
                                <a 
                                  href={delivery.file_url} 
                                  target="_blank" 
                                  rel="noreferrer" 
                                  className="w-full flex items-center justify-center gap-2 bg-cyan-300 border-2 border-black p-3 rounded-lg font-black uppercase text-sm hover:bg-cyan-400 active:translate-y-0.5 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] active:shadow-none transition-all"
                                >
                                  <Download size={18} /> Download File Produk
                                </a>
                              )}

                              {/* Tipe: Text / Fallback */}
                              {delivery.delivery_type === 'text' && delivery.text_content && (
                                <div className="bg-yellow-50 p-3 rounded-lg border-2 border-black text-sm font-bold">
                                  {delivery.text_content}
                                </div>
                              )}

                              {/* Info Masa Aktif (Jika ada) */}
                              {delivery.expires_at && (
                                <div className="mt-3 text-xs font-bold text-red-500 text-center bg-red-100 p-2 rounded border border-red-300">
                                  Masa aktif hingga: {new Date(delivery.expires_at).toLocaleDateString('id-ID', { dateStyle: 'full' })}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      ) : (
                        // Tampilan jika order status belum selesai / data delivery belum masuk
                        <div className="bg-yellow-50 border-2 border-dashed border-yellow-400 rounded-lg p-4 text-center">
                          <p className="font-bold text-yellow-700 text-sm">
                            {item.provider_message ?? "Data akses akan muncul di sini setelah produk berhasil dikirim."}
                          </p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}