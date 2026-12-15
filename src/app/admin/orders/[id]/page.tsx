"use client";

import { Package, Clock, CreditCard, CircleCheck, CircleX, ArrowLeft, Copy, Check, Download, Printer, Mail, Phone, Calendar, FileText } from "lucide-react";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";

interface OrderDetail {
  id: string;
  buyer_email: string;
  buyer_phone: string;
  status: string;
  payment_reference: string | null;
  created_at: string;
}

interface OrderItemWithProduct {
  id: string;
  quantity: number;
  effective_unit_count: number;
  unit_price: number;
  total_price: number;
  product_name: string;
  product_unit_count: number;
  provider_sku_snapshot?: string | null;
  provider_target?: string | null;
  provider_order_id?: string | null;
  provider_status?: string | null;
  provider_review?: string | null;
  provider_attempts?: number | null;
  provider_next_check_at?: string | null;
  target_data?: string | null;
  smm_order_jobs?: { service_id: string; status: string; provider_order_id: string | null; submitted_at: string | null; message: string | null } | null;
}

export default function AdminOrderDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const orderId = params.id;

  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [items, setItems] = useState<OrderItemWithProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [checking, setChecking] = useState(false);
  const [checkMessage, setCheckMessage] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    async function load() {
      setLoading(true);

      try {
        const response = await fetch(`/api/admin/orders?id=${encodeURIComponent(orderId)}`);
        if (!response.ok) throw new Error("Pesanan belum bisa dimuat");
        const detail = await response.json();
        setOrder(detail);
        setItems(detail.order_items.map((row: any) => ({
          ...row,
          product_name: row.products?.name ?? "Produk",
          product_unit_count: row.products?.unit_count ?? 0,
        })));
      } catch {
        setOrder(null);
        setItems([]);
      }

      setLoading(false);
    }

    if (orderId) {
      load();
    }
  }, [orderId, router, refresh]);

  async function checkProvider() {
    setChecking(true);
    setCheckMessage("");
    try {
      const response = await fetch("/api/cron/digiflazz", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderId }),
      });
      if (!response.ok) throw new Error((await response.json()).error);
      setCheckMessage("Data pesanan diperbarui sesuai respons penyedia.");
      setRefresh(previous => previous + 1);
    } catch (error) {
      setCheckMessage(error instanceof Error ? error.message : "Status belum bisa dimuat");
    } finally {
      setChecking(false);
    }
  }

  async function attachSmmOrder(event: React.FormEvent<HTMLFormElement>, itemId: string) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setChecking(true);
    setCheckMessage("");
    try {
      const response = await fetch("/api/admin/smm", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "attach", itemId, providerId: String(form.get("providerId")).trim(), confirmed: form.get("confirmed") === "on" }),
      });
      if (!response.ok) throw new Error((await response.json()).error);
      setCheckMessage("Referensi disimpan. Status akan diperiksa kembali.");
      setRefresh(value => value + 1);
    } catch (error) {
      setCheckMessage(error instanceof Error ? error.message : "Referensi gagal disimpan");
    } finally {
      setChecking(false);
    }
  }

  const grandTotal = items.reduce((sum, it) => sum + it.total_price, 0);
  const totalUnits = items.reduce((sum, it) => sum + it.effective_unit_count, 0);

  const getStatusBadge = (status: string) => {
    const styles = {
      pending: "bg-yellow-300 text-black border-black",
      paid: "bg-cyan-300 text-black border-black",
      completed: "bg-green-300 text-black border-black",
      cancelled: "bg-red-400 text-black border-black",
    };

    const icons = { pending: Clock, paid: CreditCard, completed: CircleCheck, cancelled: CircleX };

    return {
      className: styles[status as keyof typeof styles] || styles.pending,
      icon: icons[status as keyof typeof icons] || Package,
    };
  };

  const statusBadge = order ? getStatusBadge(order.status) : null;

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return {
      date: date.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }),
      time: date.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }),
    };
  };

  const downloadInvoice = async () => {
    if (!order) return;
    setDownloading(true);

    try {
      const formattedDate = formatDate(order.created_at);

      const invoiceHTML = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="UTF-8">
          <title>Invoice - ${orderId}</title>
          <style>
            * { margin: 0; padding: 0; box-sizing: border-box; }
            body {
              font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
              padding: 40px;
              background: #f4f4f0;
              color: #000;
            }
            .container {
              max-width: 800px;
              margin: 0 auto;
              background: #fff;
              padding: 40px;
              border: 4px solid #000;
              box-shadow: 8px 8px 0px 0px rgba(0,0,0,1);
              border-radius: 16px;
            }
            .header {
              display: flex;
              justify-content: space-between;
              align-items: start;
              margin-bottom: 40px;
              padding-bottom: 20px;
              border-bottom: 4px dashed #000;
            }
            .logo {
              font-size: 32px;
              font-weight: 900;
              color: #000;
              text-transform: uppercase;
            }
            .invoice-info { text-align: right; }
            .invoice-info h1 { font-size: 28px; color: #000; margin-bottom: 8px; font-weight: 900; text-transform: uppercase; }
            .invoice-info .invoice-id { font-size: 16px; color: #333; font-family: monospace; font-weight: bold; }
            .status-badge {
              display: inline-block;
              padding: 6px 16px;
              border: 2px solid #000;
              border-radius: 8px;
              font-size: 14px;
              font-weight: 900;
              margin-top: 12px;
              text-transform: uppercase;
              box-shadow: 2px 2px 0px 0px rgba(0,0,0,1);
            }
            .status-completed { background: #86efac; }
            .status-pending { background: #fde047; }
            .status-paid { background: #67e8f9; }
            .status-cancelled { background: #f87171; }

            .info-section { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-bottom: 32px; }
            .info-box { background: #f4f4f0; padding: 20px; border: 2px solid #000; border-radius: 12px; }
            .info-box h3 { font-size: 14px; color: #000; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 12px; font-weight: 900; }
            .info-item { margin-bottom: 12px; }
            .info-item:last-child { margin-bottom: 0; }
            .info-label { font-size: 12px; color: #666; margin-bottom: 4px; font-weight: bold; text-transform: uppercase; }
            .info-value { font-size: 16px; color: #000; font-weight: 700; }

            .items-table { width: 100%; border-collapse: collapse; margin-bottom: 24px; }
            .items-table thead { background: #f4f4f0; border-bottom: 2px solid #000; }
            .items-table th { padding: 16px; text-align: left; font-size: 14px; font-weight: 900; color: #000; text-transform: uppercase; letter-spacing: 1px; }
            .items-table td { padding: 16px; border-bottom: 2px solid #000; font-size: 16px; color: #000; font-weight: bold; }
            .items-table tbody tr:last-child td { border-bottom: none; }
            .item-name { font-weight: 900; color: #000; }
            .item-details { font-size: 14px; color: #666; margin-top: 4px; font-weight: 600; }
            .text-right { text-align: right; }

            .summary { background: #f4f4f0; padding: 24px; border: 2px solid #000; border-radius: 12px; margin-top: 24px; }
            .summary-row { display: flex; justify-content: space-between; padding: 8px 0; font-size: 16px; font-weight: bold; }
            .summary-row.total { border-top: 4px dashed #000; margin-top: 12px; padding-top: 16px; font-size: 20px; font-weight: 900; color: #000; }

            .footer { margin-top: 40px; padding-top: 24px; border-top: 2px dashed #000; text-align: center; font-size: 14px; color: #666; font-weight: bold; }
            .footer strong { color: #000; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <div>
                <div class="logo">iStore.com</div>
                <p style="font-size: 14px; color: #666; margin-top: 4px; font-weight: bold;">E-Commerce Digital #1</p>
              </div>
              <div class="invoice-info">
                <h1>INVOICE</h1>
                <div class="invoice-id">ID: ${orderId}</div>
                <span class="status-badge status-${order.status}">${order.status}</span>
              </div>
            </div>

            <div class="info-section">
              <div class="info-box">
                <h3>Informasi Customer</h3>
                <div class="info-item">
                  <div class="info-label">Email</div>
                  <div class="info-value">${order.buyer_email}</div>
                </div>
                <div class="info-item">
                  <div class="info-label">WhatsApp</div>
                  <div class="info-value">${order.buyer_phone}</div>
                </div>
              </div>

              <div class="info-box">
                <h3>Informasi Transaksi</h3>
                <div class="info-item">
                  <div class="info-label">Tanggal & Waktu</div>
                  <div class="info-value">${formattedDate.date}</div>
                  <div style="font-size: 14px; color: #666; margin-top: 2px; font-weight: bold;">${formattedDate.time} WIB</div>
                </div>
                <div class="info-item">
                  <div class="info-label">Payment Reference</div>
                  <div class="info-value">${order.payment_reference || "Belum ada"}</div>
                </div>
              </div>
            </div>

            <table class="items-table">
              <thead>
                <tr>
                  <th style="width: 50%;">Produk</th>
                  <th>Qty</th>
                  <th class="text-right">Harga</th>
                  <th class="text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                ${items.map((item, idx) => `
                  <tr>
                    <td>
                      <div class="item-name">${idx + 1}. ${item.product_name}</div>
                      <div class="item-details">
                        ${item.product_unit_count} akun/paket × ${item.quantity} paket = ${item.effective_unit_count} akun total
                      </div>
                    </td>
                    <td>${item.quantity}</td>
                    <td class="text-right">Rp ${item.unit_price.toLocaleString("id-ID")}</td>
                    <td class="text-right">Rp ${item.total_price.toLocaleString("id-ID")}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>

            <div class="summary">
              <div class="summary-row">
                <span>Total Akun:</span>
                <span>${totalUnits} akun</span>
              </div>
              <div class="summary-row total">
                <span>TOTAL PEMBAYARAN:</span>
                <span>Rp ${grandTotal.toLocaleString("id-ID")}</span>
              </div>
            </div>

            <div class="footer">
              <p><strong>Terima kasih atas pembelian Anda!</strong></p>
              <p style="margin-top: 8px;">Jika ada pertanyaan, silakan hubungi customer service kami.</p>
            </div>
          </div>
        </body>
        </html>
      `;

      const blob = new Blob([invoiceHTML], { type: 'text/html' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Invoice-${orderId?.slice(0, 8)}-${new Date().getTime()}.html`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);

      const printWindow = window.open('', '_blank');
      if (printWindow) {
        printWindow.document.write(invoiceHTML);
        printWindow.document.close();
        setTimeout(() => { printWindow.print(); }, 250);
      }

    } catch (error) {
      console.error('Error generating invoice:', error);
    } finally {
      setDownloading(false);
    }
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-[#f4f4f0] flex items-center justify-center">
        <div className="bg-white border-4 border-black px-8 py-6 rounded-2xl shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] flex items-center gap-3">
          <div className="w-6 h-6 border-4 border-black border-t-transparent rounded-full animate-spin" />
          <span className="font-black uppercase tracking-widest text-lg">Memuat Detail...</span>
        </div>
      </main>
    );
  }

  if (!order) {
    return (
      <main className="min-h-screen bg-[#f4f4f0] flex items-center justify-center px-4">
        <div className="bg-red-400 border-4 border-black p-12 text-center rounded-3xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] max-w-md w-full">
          <CircleX className="w-16 h-16 mx-auto mb-4 text-black" strokeWidth={2.5} />
          <h1 className="text-2xl font-black uppercase mb-2">Order Tidak Ditemukan</h1>
          <p className="font-bold text-black/80 mb-6">Data pesanan gagal dimuat atau ID tidak valid.</p>
          <button onClick={() => router.push("/admin/dashboard")} className="px-6 py-3 bg-white border-2 border-black font-black uppercase shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all">
            Kembali
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f4f4f0] text-black py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-6">
        
        {/* ─── TOP NAVIGATION ─── */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white border-4 border-black p-4 rounded-2xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
          <button
            onClick={() => router.push("/admin/dashboard")}
            className="flex items-center gap-2 px-4 py-2.5 bg-[#f4f4f0] hover:bg-gray-200 border-2 border-black rounded-xl font-black uppercase text-sm shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all w-full sm:w-auto"
          >
            <ArrowLeft size={18} strokeWidth={3} /> Kembali
          </button>

          <button
            onClick={() => copyToClipboard(order.id)}
            className="flex items-center gap-2 px-4 py-2.5 bg-yellow-300 hover:bg-yellow-400 border-2 border-black rounded-xl font-black uppercase text-sm shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all w-full sm:w-auto justify-center"
          >
            <span className="font-mono text-xs truncate max-w-[150px]">Order #{orderId?.slice(0, 8)}...</span>
            {copied ? <Check size={18} strokeWidth={3} /> : <Copy size={18} strokeWidth={3} />}
          </button>
        </div>

        {/* ─── MAIN ORDER CARD ─── */}
        <div className="bg-white border-4 border-black rounded-3xl overflow-hidden shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
          
          {/* Header Card */}
          <div className="p-6 sm:p-8 border-b-4 border-black border-dashed bg-cyan-50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-3xl font-black uppercase mb-2">Detail Order</h1>
              <p className="text-sm font-bold text-gray-600 font-mono">ID: {order.id}</p>
            </div>
            {statusBadge && (
              <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-black uppercase border-2 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] ${statusBadge.className}`}>
                <statusBadge.icon size={18} strokeWidth={3} />
                {order.status}
              </div>
            )}
          </div>

          {/* Info Grid */}
          <div className="p-6 sm:p-8 grid grid-cols-1 md:grid-cols-2 gap-6 bg-white">
            
            {/* Customer Info */}
            <div className="space-y-4">
              <h3 className="text-xs font-black uppercase tracking-wider text-gray-500 flex items-center gap-2">
                <div className="w-2 h-2 bg-black rounded-full" /> Informasi Customer
              </h3>
              <div className="bg-[#f4f4f0] border-2 border-black rounded-xl p-4 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] flex items-center gap-4">
                <div className="w-10 h-10 bg-cyan-300 border-2 border-black rounded-lg flex items-center justify-center shrink-0">
                  <Mail size={20} strokeWidth={2.5} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-gray-500 uppercase">Email</p>
                  <p className="font-black text-sm truncate">{order.buyer_email}</p>
                </div>
              </div>
              <div className="bg-[#f4f4f0] border-2 border-black rounded-xl p-4 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] flex items-center gap-4">
                <div className="w-10 h-10 bg-green-300 border-2 border-black rounded-lg flex items-center justify-center shrink-0">
                  <Phone size={20} strokeWidth={2.5} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-gray-500 uppercase">WhatsApp</p>
                  <p className="font-black text-sm">{order.buyer_phone}</p>
                </div>
              </div>
            </div>

            {/* Transaction Info */}
            <div className="space-y-4">
              <h3 className="text-xs font-black uppercase tracking-wider text-gray-500 flex items-center gap-2">
                <div className="w-2 h-2 bg-black rounded-full" /> Informasi Transaksi
              </h3>
              <div className="bg-[#f4f4f0] border-2 border-black rounded-xl p-4 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] flex items-center gap-4">
                <div className="w-10 h-10 bg-purple-300 border-2 border-black rounded-lg flex items-center justify-center shrink-0">
                  <Calendar size={20} strokeWidth={2.5} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-gray-500 uppercase">Tanggal</p>
                  <p className="font-black text-sm">{formatDate(order.created_at).date}</p>
                  <p className="text-xs font-bold text-gray-500">{formatDate(order.created_at).time} WIB</p>
                </div>
              </div>
              <div className="bg-[#f4f4f0] border-2 border-black rounded-xl p-4 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] flex items-center gap-4">
                <div className="w-10 h-10 bg-yellow-300 border-2 border-black rounded-lg flex items-center justify-center shrink-0">
                  <FileText size={20} strokeWidth={2.5} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-gray-500 uppercase">Payment Reference</p>
                  <p className="font-black font-mono text-sm truncate">{order.payment_reference || "Belum ada"}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Order Items */}
          <div className="p-6 sm:p-8 bg-gray-50 border-t-4 border-black">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-black uppercase">Item Pesanan</h2>
              <span className="text-xs font-black uppercase bg-black text-white px-3 py-1 rounded-md">{items.length} Item</span>
            </div>

            {items.length === 0 ? (
              <div className="text-center py-12 border-2 border-black border-dashed rounded-2xl bg-white">
                <Package className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                <p className="font-black uppercase text-gray-500">Tidak ada item</p>
              </div>
            ) : (
              <div className="space-y-4">
                {items.map((item, idx) => (
                  <div key={item.id} className="bg-white border-2 border-black rounded-xl p-5 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div className="flex items-start gap-4">
                      <div className="w-8 h-8 bg-cyan-300 border-2 border-black rounded-lg flex items-center justify-center font-black shrink-0">
                        {idx + 1}
                      </div>
                      <div>
                        <h3 className="font-black uppercase text-lg leading-tight mb-1">{item.product_name}</h3>
                        {item.smm_order_jobs && (
                          <div className="my-2 space-y-2 text-sm break-all">
                            <p>IndoSMM #{item.smm_order_jobs.service_id} ? {item.smm_order_jobs.status}</p>
                            <p>Tujuan: {item.target_data}</p>
                            <p>Order penyedia: {item.smm_order_jobs.provider_order_id ?? "Belum terkonfirmasi"}</p>
                            {item.smm_order_jobs.status === "review" && item.smm_order_jobs.submitted_at && !item.smm_order_jobs.provider_order_id && (
                              <form className="space-y-2" onSubmit={event => attachSmmOrder(event, item.id)}>
                                <label className="block font-bold">ID pesanan dari dashboard IndoSMM
                                  <input className="block max-w-full rounded border-2 border-black p-2" name="providerId" inputMode="numeric" required />
                                </label>
                                <label className="flex gap-2"><input type="checkbox" name="confirmed" required /> Layanan, tautan, dan jumlah sudah cocok di dashboard IndoSMM</label>
                                <button className="min-h-11 font-bold underline" disabled={checking}>Cocokkan Referensi</button>
                              </form>
                            )}
                            {checkMessage && <p role="status">{checkMessage}</p>}
                          </div>
                        )}
                        {(item.provider_sku_snapshot || item.provider_order_id || item.provider_review) && (
                          <div className="my-2 space-y-1 text-sm break-words">
                            <p>SKU: {item.provider_sku_snapshot ?? "Pesanan lama"}</p>
                            <p>Tujuan penyedia: {item.provider_target ?? "-"}</p>
                            <p>Referensi Digiflazz: {item.provider_order_id ?? "Belum dikirim"}</p>
                            <p>Status: {item.provider_status ?? "Menunggu"}{item.provider_review ? ` ? ${item.provider_review}` : ""}</p>
                            {item.provider_next_check_at && <p>Cek berikutnya: {new Date(item.provider_next_check_at).toLocaleString("id-ID")}</p>}
                            {order.status === "paid" && <button type="button" onClick={checkProvider} disabled={checking} className="min-h-11 font-bold underline">
                              {checking ? "Memeriksa..." : "Perbarui Status Digiflazz"}
                            </button>}
                            {checkMessage && <p role="status">{checkMessage}</p>}
                          </div>
                        )}
                        <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-gray-600">
                          <span className="bg-gray-100 px-2 py-0.5 rounded border border-gray-300">{item.product_unit_count} akun/paket</span>
                          <span>×</span>
                          <span className="bg-gray-100 px-2 py-0.5 rounded border border-gray-300">{item.quantity} paket</span>
                          <span>=</span>
                          <span className="bg-green-300 px-2 py-0.5 rounded border border-black text-black">{item.effective_unit_count} akun</span>
                        </div>
                        <p className="text-xs font-bold text-gray-400 mt-2">@ Rp {item.unit_price.toLocaleString("id-ID")}/paket</p>
                      </div>
                    </div>
                    <div className="text-left sm:text-right w-full sm:w-auto bg-[#f4f4f0] sm:bg-transparent p-2 sm:p-0 rounded-lg border-2 border-black sm:border-0">
                      <p className="text-xl font-black">Rp {item.total_price.toLocaleString("id-ID")}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Summary */}
            <div className="mt-8 pt-6 border-t-4 border-black border-dashed flex flex-col items-end gap-3">
              <div className="flex justify-between w-full sm:w-72 text-sm font-bold text-gray-600">
                <span>Total Akun</span>
                <span className="bg-black text-white px-2 py-0.5 rounded-md text-xs">{totalUnits} akun</span>
              </div>
              <div className="flex justify-between items-center w-full sm:w-72 bg-yellow-300 border-2 border-black p-4 rounded-xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                <span className="font-black uppercase text-sm">Total</span>
                <span className="text-2xl font-black">Rp {grandTotal.toLocaleString("id-ID")}</span>
              </div>
            </div>
          </div>
        </div>

        {/* ─── ACTION BUTTONS ─── */}
        <div className="flex flex-col sm:flex-row justify-end gap-3 pb-8">
          <button
            onClick={downloadInvoice}
            disabled={downloading}
            className="flex items-center justify-center gap-2 px-8 py-4 bg-green-400 border-2 border-black rounded-xl font-black uppercase text-sm shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:bg-green-500 active:translate-x-[4px] active:translate-y-[4px] active:shadow-none transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {downloading ? (
              <><div className="w-5 h-5 border-4 border-black border-t-transparent rounded-full animate-spin" /> Generating...</>
            ) : (
              <><Download size={20} strokeWidth={3} /> Download Invoice</>
            )}
          </button>

          <button
            onClick={() => window.print()}
            className="flex items-center justify-center gap-2 px-8 py-4 bg-white border-2 border-black rounded-xl font-black uppercase text-sm shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:bg-gray-100 active:translate-x-[4px] active:translate-y-[4px] active:shadow-none transition-all"
          >
            <Printer size={20} strokeWidth={3} /> Print
          </button>
        </div>

      </div>
    </main>
  );
}