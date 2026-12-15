"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import SmmOrderDialog from "@/components/SmmOrderDialog";
import { toProductRow } from "@/lib/publicCatalog";
import DigitalTargetDialog from "@/components/DigitalTargetDialog";
import { CartRecommendation } from "@/components/CartPanel";
import { accountFetch } from "@/lib/accountClient";
import { supabase } from "@/lib/supabaseClient";
import { cartItemTotal, cartLineKey, useCart, type CartItem } from "@/context/CartContext";
import {
  ShieldCheck, ShoppingBag, Zap, Smartphone, Mail, Trash2, Minus, Plus, AlertCircle, Info, CheckCircle2, ArrowRight, ChevronDown
} from "lucide-react";

export default function CheckoutPage() {
  const router = useRouter();
  const {
    cart,
    updateQuantity,
    removeFromCart,
    totalPrice,
    totalUnitsInCart,
    stockAvailable,
    isCartLoading,
    addToCart,
    setCartOpen,
    totalItems,
    refreshCatalog,
    catalog,
    replaceTarget,
    cartOpen,
  } = useCart();

  const [editingSmm, setEditingSmm] = useState<CartItem | null>(null);
  const smmProduct = catalog?.find(product => product.id === editingSmm?.productId);
  const [editingTarget, setEditingTarget] = useState<CartItem | null>(null);
  const targetProduct = catalog?.find(product => product.id === editingTarget?.productId);
  const [payment, setPayment] = useState<{ code: string; url: string; total: number } | null>(null);
  const [buyerEmail, setBuyerEmail] = useState("");
  const [buyerPhone, setBuyerPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user.email) {
        setBuyerEmail(session.user.email);
      } else {
        setBuyerEmail("");
        router.replace("/login?next=checkout");
      }
    });
    return () => subscription.unsubscribe();
  }, [router]);

  // Validasi nomor WA real-time
  useEffect(() => {
    if (!buyerPhone) {
      setPhoneError(null);
      return;
    }

    const cleanPhone = buyerPhone.replace(/\D/g, "");

    if (cleanPhone.length > 0 && cleanPhone.length < 10) {
      setPhoneError("Nomor WA terlalu pendek (min. 10 digit)");
      return;
    }

    if (cleanPhone.startsWith("62")) {
      if (cleanPhone.length < 12) setPhoneError("Format tidak valid (628...)");
      else setPhoneError(null);
    } else if (cleanPhone.startsWith("0")) {
      if (cleanPhone.length < 11) setPhoneError("Format tidak valid (08...)");
      else setPhoneError(null);
    } else if (cleanPhone.startsWith("8")) {
      if (cleanPhone.length < 10) setPhoneError("Format tidak valid (812...)");
      else setPhoneError(null);
    } else {
      setPhoneError("Nomor WA harus diawali 08, 62, atau 8");
    }
  }, [buyerPhone]);

  const handleQuantityChange = (productId: string, newQuantity: number) => {
    if (newQuantity < 1) {
      removeFromCart(productId);
      return;
    }
    const success = updateQuantity(productId, newQuantity);
    if (!success) {
      alert("Stok tidak cukup untuk menambah jumlah.");
    }
  };

  const handleManualQuantityChange = (productId: string, value: string) => {
    const cleanValue = value.replace(/\D/g, "");
    if (cleanValue === "") {
      updateQuantity(productId, 1);
      return;
    }
    const newQuantity = parseInt(cleanValue);
    if (newQuantity < 1) {
      updateQuantity(productId, 1);
      return;
    }
    const success = updateQuantity(productId, newQuantity);
    if (!success) {
      alert("Stok tidak cukup untuk jumlah yang diinginkan.");
    }
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (cart.length === 0) return setError("Keranjang kosong.");
    if (!buyerEmail) return;
    if (cart.some(item => item.productType === "ppob" && !item.targetCheck)) return setError("Cek tujuan setiap item PPOB atau game sebelum melanjutkan.");
    if (!buyerPhone || phoneError) return setError("Nomor WhatsApp tidak valid.");

    setLoading(true);

    try {
      const affiliateCode = localStorage.getItem("affiliate_ref") || null;

      const payload = {
        buyerPhone,
        referralCode: affiliateCode,
        items: cart.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
          target_data: item.target_data || null,
        })),
      };

      const fingerprint = JSON.stringify(payload);
      const storageKey = "istore.checkoutAttempt";
      const saved = JSON.parse(sessionStorage.getItem(storageKey) ?? "null");
      const attempt = saved?.fingerprint === fingerprint ? saved.attempt : crypto.randomUUID();
      sessionStorage.setItem(storageKey, JSON.stringify({ fingerprint, attempt }));

      const res = await accountFetch("/api/orders/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...payload, attempt, expectedTotal: totalPrice,
          items: payload.items.map((item, index) => ({ ...item, target_check: cart[index].targetCheck?.token })),
        }),
      });

      if (res.status === 401) {
        router.replace("/login?next=checkout");
        setLoading(false);
        return;
      }
      const data = await res.json();

      if (data.statusUrl) {
        router.push(data.statusUrl);
        setLoading(false);
        return;
      }

      if (!res.ok || !data.success) {
        if (data.priceChanged) await refreshCatalog();
        setError(data?.error || "Gagal memproses pesanan.");
        setLoading(false);
        return;
      }

      if (data.paymentUrl && data.orderId) {
        sessionStorage.setItem(storageKey, JSON.stringify({ fingerprint, attempt, orderId: data.orderId }));
        setPayment({ code: data.orderId, url: data.paymentUrl, total: data.grandTotal });
        setLoading(false);
      } else {
        setError("Tidak ada URL pembayaran. Hubungi admin.");
        setLoading(false);
      }
    } catch (err: any) {
      console.error("Checkout error:", err);
      setError("Terjadi kesalahan sistem. Silakan coba lagi.");
      setLoading(false);
    }
  }

  // ─── TAMPILAN JIKA PEMBAYARAN BERHASIL DIBUAT ───
  if (payment) {
    return (
      <main className="min-h-screen bg-[#f4f4f0] py-16 px-4 flex items-center justify-center">
        <div className="w-full max-w-2xl bg-white border-4 border-black p-8 md:p-12 rounded-3xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] text-center relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-green-300 rounded-bl-full border-b-4 border-l-4 border-black opacity-50 pointer-events-none" />
          
          <div className="w-20 h-20 bg-green-300 border-4 border-black rounded-full flex items-center justify-center mx-auto mb-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
            <CheckCircle2 size={40} className="text-black" strokeWidth={2.5} />
          </div>
          
          <h1 className="text-3xl font-black uppercase mb-3">Pesanan Siap Dibayar</h1>
          <p className="font-bold text-gray-600 mb-8">Simpan kode transaksi ini untuk memeriksa status pesanan Anda.</p>
          
          <div className="bg-[#f4f4f0] border-2 border-black p-6 rounded-xl mb-8">
            <label className="block text-sm font-black uppercase mb-2">Kode Transaksi</label>
            <input 
              readOnly 
              className="w-full text-center text-xl font-black tracking-widest bg-white border-2 border-black rounded-lg px-4 py-3 mb-4 focus:outline-none focus:ring-0 focus:shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] transition-all" 
              value={payment.code} 
              onFocus={event => event.currentTarget.select()} 
            />
            <div className="flex justify-between items-center border-t-2 border-black border-dashed pt-4">
              <span className="font-bold text-gray-600">Total Tagihan</span>
              <span className="text-2xl font-black text-brand">Rp {payment.total.toLocaleString("id-ID")}</span>
            </div>
          </div>
          
          <div className="flex flex-col sm:flex-row gap-3">
            {/* PERBAIKAN: Teks tombol jadi netral */}
            <a 
              href={payment.url} 
              className="flex-1 flex items-center justify-center gap-2 px-6 py-4 bg-yellow-400 border-2 border-black font-black uppercase shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:bg-yellow-500 active:translate-x-[4px] active:translate-y-[4px] active:shadow-none transition-all"
            >
              Bayar Sekarang <ArrowRight size={20} strokeWidth={3} />
            </a>
            <Link 
              href={`/status?order=${encodeURIComponent(payment.code)}`} 
              className="flex-1 flex items-center justify-center gap-2 px-6 py-4 bg-white border-2 border-black font-black uppercase shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:bg-gray-50 active:translate-x-[4px] active:translate-y-[4px] active:shadow-none transition-all"
            >
              Cek Status
            </Link>
          </div>
        </div>
      </main>
    );
  }

  // ─── TAMPILAN LOADING ───
  if (isCartLoading || !buyerEmail) {
    return (
      <main className="min-h-screen bg-[#f4f4f0] flex items-center justify-center">
        <div className="bg-white border-4 border-black px-8 py-6 rounded-2xl shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] flex items-center gap-3">
          <Zap className="w-6 h-6 animate-pulse text-black" />
          <span className="font-black uppercase tracking-widest text-lg">Memuat...</span>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f4f4f0] text-black pt-10 pb-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Header Checkout */}
        <div className="mb-10 text-center md:text-left">
          <h1 className="text-4xl font-black uppercase flex items-center justify-center md:justify-start gap-3 mb-2">
            <ShieldCheck className="w-10 h-10 text-black" strokeWidth={2.5} />
            Checkout
          </h1>
          <p className="font-bold text-gray-600">Periksa isi keranjang dan informasi kontak sebelum membayar.</p>
        </div>

        {cart.length === 0 ? (
          <div className="text-center py-24 bg-white border-4 border-black border-dashed rounded-3xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
            <div className="w-24 h-24 mx-auto mb-6 bg-cyan-100 rounded-full border-4 border-black flex items-center justify-center">
              <ShoppingBag size={40} strokeWidth={2.5} className="text-black" />
            </div>
            <h2 className="text-3xl font-black uppercase mb-3">Keranjang Kosong</h2>
            <p className="font-bold text-gray-600 mb-8 max-w-md mx-auto">Anda belum memilih produk apapun. Yuk telusuri katalog produk digital kami!</p>
            <Link 
              href="/products" 
              className="inline-flex items-center gap-2 px-8 py-4 bg-yellow-400 border-2 border-black font-black uppercase shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:bg-yellow-500 active:translate-x-[4px] active:translate-y-[4px] active:shadow-none transition-all"
            >
              <Zap className="w-5 h-5" strokeWidth={3} /> Mulai Belanja
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            
            {/* ─── KOLOM KIRI: LIST PRODUK & INFORMASI KONTAK ─── */}
            <div className="lg:col-span-7 space-y-8">
              
              {/* 1. Rincian Produk */}
              <div className="bg-white border-4 border-black rounded-2xl p-6 sm:p-8 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]">
                <div className="flex items-center justify-between mb-6 border-b-4 border-black border-dashed pb-4">
                  <h2 className="text-xl font-black uppercase flex items-center gap-3">
                    <span className="bg-black text-white w-8 h-8 rounded-lg flex items-center justify-center text-sm shadow-[2px_2px_0px_0px_rgba(0,0,0,0.5)]">1</span>
                    Rincian Pesanan
                  </h2>
                  <Link href="/products" className="text-sm font-bold underline decoration-2 underline-offset-4 hover:text-gray-600 transition-colors">Tambah Produk</Link>
                </div>

                <div className="space-y-4">
                  {cart.map((item) => (
                    <div key={cartLineKey(item)} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-[#f4f4f0] border-2 border-black">
                      <div className="flex-1">
                        <h3 className="font-black uppercase text-lg leading-tight">{item.name}</h3>

                        {/* ─── BAGIAN DESKRIPSI YANG DIPERBARUI ─── */}
                        {item.description && (
                          <details className="mt-2 group/details">
                            <summary className="text-xs font-bold text-cyan-600 hover:text-black cursor-pointer list-none flex items-center gap-1 select-none outline-none">
                              <span className="group-open/details:hidden flex items-center gap-1">
                                + Lihat Deskripsi <ChevronDown size={14} />
                              </span>
                              <span className="hidden group-open/details:flex items-center gap-1">
                                - Tutup Deskripsi <ChevronDown size={14} className="rotate-180" />
                              </span>
                            </summary>
                            <div className="mt-2 bg-white border-2 border-black p-3 rounded-lg text-xs sm:text-sm font-medium text-gray-700 leading-relaxed whitespace-pre-wrap max-h-40 overflow-y-auto">
                              {item.description}
                            </div>
                          </details>
                        )}

                        {/* Target Data PPOB */}
                        {item.target_data && (
                          <div className="inline-flex items-center gap-1.5 mt-3 px-2.5 py-1 rounded-md bg-cyan-300 border-2 border-black text-black text-xs font-black uppercase shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                            <Smartphone className="w-3.5 h-3.5" strokeWidth={3} />
                            <span className="min-w-0 break-all normal-case">Target: {item.target_data}</span>
                          </div>
                        )}

                        {item.productType === "ppob" && (
                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            {item.targetCheck?.nickname && <span className="font-bold">{item.targetCheck.nickname}</span>}
                            <button type="button" className="min-h-11 font-bold underline"
                              onClick={() => {
                                if (catalog?.some(product => product.id === item.productId && product.targetKind)) setEditingTarget(item);
                                else setError("Produk ini sedang tidak tersedia. Hapus dari keranjang untuk melanjutkan.");
                              }}>
                              {item.targetCheck ? "Cek Ulang Tujuan" : "Cek Tujuan"}
                            </button>
                          </div>
                        )}

                        {item.productType === "smm" && (
                          <button type="button" className="min-h-11 font-bold underline" onClick={() => {
                            if (catalog?.some(product => product.id === item.productId && product.smm)) setEditingSmm(item);
                            else setError("Layanan SMM sedang tidak tersedia.");
                          }}>Ubah Tautan atau Jumlah</button>
                        )}

                        {/* Quantity Controls */}
                        <div className="flex items-center gap-2 mt-4">
                          <button disabled={item.productType === "smm"} onClick={() => handleQuantityChange(cartLineKey(item), item.quantity - 1)} className="w-9 h-9 rounded-lg bg-white border-2 border-black flex items-center justify-center shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all">
                            <Minus className="w-4 h-4" strokeWidth={3} />
                          </button>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={item.quantity}
                            readOnly={["ppob", "smm"].includes(item.productType)}
                            onChange={(e) => handleManualQuantityChange(cartLineKey(item), e.target.value)}
                            onFocus={(e) => e.target.select()}
                            className="w-14 h-9 text-center bg-white border-2 border-black rounded-lg font-black focus:outline-none focus:shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] transition-all"
                          />
                          <button disabled={["ppob", "smm"].includes(item.productType)} onClick={() => handleQuantityChange(cartLineKey(item), item.quantity + 1)} className="w-9 h-9 rounded-lg bg-white border-2 border-black flex items-center justify-center shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all">
                            <Plus className="w-4 h-4" strokeWidth={3} />
                          </button>

                          <button onClick={() => removeFromCart(cartLineKey(item))} className="ml-2 w-9 h-9 rounded-lg bg-red-400 border-2 border-black flex items-center justify-center shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all hover:bg-red-500">
                            <Trash2 className="w-4 h-4" strokeWidth={2.5} />
                          </button>
                        </div>
                      </div>

                      <div className="text-left sm:text-right border-t-2 border-black border-dashed sm:border-t-0 pt-3 sm:pt-0">
                        <p className="font-black text-xl">
                          Rp {cartItemTotal(item).toLocaleString("id-ID")}
                        </p>
                        <p className="text-xs font-bold text-gray-500 mt-1">@ Rp {item.price.toLocaleString("id-ID")}{item.productType === "smm" ? " / 1.000" : ""}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 2. Informasi Kontak */}
              <div className="bg-white border-4 border-black rounded-2xl p-6 sm:p-8 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]">
                <div className="flex items-center gap-3 mb-6 border-b-4 border-black border-dashed pb-4">
                  <span className="bg-black text-white w-8 h-8 rounded-lg flex items-center justify-center text-sm shadow-[2px_2px_0px_0px_rgba(0,0,0,0.5)]">2</span>
                  <h2 className="text-xl font-black uppercase">Informasi Kontak</h2>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Email */}
                  <div className="space-y-2">
                    <label className="text-sm font-black uppercase flex items-center gap-2">
                      <Mail className="w-4 h-4" strokeWidth={2.5} /> Alamat Email
                    </label>
                    <input
                      type="email"
                      value={buyerEmail}
                      readOnly
                      className="w-full bg-[#f4f4f0] border-2 border-black rounded-xl px-4 py-3 font-bold"
                    />
                  </div>

                  {/* WA */}
                  <div className="space-y-2">
                    <label className="text-sm font-black uppercase flex items-center gap-2">
                      <Smartphone className="w-4 h-4" strokeWidth={2.5} /> WhatsApp Aktif
                    </label>
                    <input
                      type="tel"
                      value={buyerPhone}
                      onChange={(e) => setBuyerPhone(e.target.value)}
                      className={`w-full bg-[#f4f4f0] border-2 ${phoneError ? 'border-red-500' : 'border-black'} rounded-xl px-4 py-3 font-bold focus:outline-none focus:ring-0 focus:shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] focus:-translate-y-0.5 focus:bg-white transition-all appearance-none`}
                      placeholder="08123456789"
                    />
                    {phoneError && <p className="text-xs font-bold text-red-500 flex items-center gap-1"><AlertCircle className="w-3.5 h-3.5" strokeWidth={3} /> {phoneError}</p>}
                  </div>
                </div>

                <div className="mt-6 p-4 rounded-xl bg-cyan-100 border-2 border-black flex items-start gap-3">
                  <Info className="w-5 h-5 shrink-0 text-black mt-0.5" strokeWidth={2.5} />
                  <p className="text-sm font-bold text-black leading-relaxed">Gunakan nomor WhatsApp aktif agar kami dapat menghubungi Anda jika pesanan membutuhkan bantuan.</p>
                </div>
              </div>
            </div>

            {/* ─── KOLOM KANAN: STICKY ORDER SUMMARY ─── */}
            <div className="lg:col-span-5">
              <div className="bg-white border-4 border-black rounded-2xl p-6 sm:p-8 sticky top-28 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
                <h2 className="text-2xl font-black uppercase mb-6 border-b-4 border-black border-dashed pb-4">Ringkasan Pesanan</h2>

                <div className="space-y-4 mb-6">
                  <div className="flex justify-between items-center font-bold text-gray-600">
                    <span>Total Produk</span>
                    <span className="bg-black text-white px-3 py-1 rounded-full text-sm">{totalItems} Item</span>
                  </div>

                  {stockAvailable !== null && totalUnitsInCart > stockAvailable && (
                    <div className="flex items-center gap-2 text-sm font-bold text-black bg-red-400 border-2 border-black rounded-lg p-3 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                      <AlertCircle className="w-5 h-5 shrink-0" strokeWidth={2.5} />
                      Stok untuk pesanan baru terbatas (tersedia: {stockAvailable}).
                    </div>
                  )}

                  <div className="flex justify-between items-end pt-6 border-t-4 border-black border-dashed mt-4">
                    <span className="font-black uppercase text-gray-600">Total Tagihan</span>
                    <span className="text-3xl font-black text-black">
                      Rp {totalPrice.toLocaleString("id-ID")}
                    </span>
                  </div>
                </div>

                {error && (
                  <div className="mb-6 flex items-start gap-2 text-sm font-bold bg-red-400 border-2 border-black rounded-lg p-3 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                    <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" strokeWidth={2.5} />
                    <p>{error}</p>
                  </div>
                )}

                <button
                  onClick={handleSubmit}
                  disabled={loading || !buyerEmail || !buyerPhone || !!phoneError}
                  className="w-full py-4 rounded-xl bg-yellow-400 border-2 border-black text-black font-black uppercase text-lg shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:bg-yellow-500 active:translate-x-[4px] active:translate-y-[4px] active:shadow-none transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {loading ? (
                    <>
                      <div className="w-5 h-5 border-4 border-black border-t-transparent rounded-full animate-spin" />
                      Memproses...
                    </>
                  ) : (
                    <>
                      Lanjut ke Pembayaran <ArrowRight size={20} strokeWidth={3} />
                    </>
                  )}
                </button>

                {!cartOpen && <div className="mt-5"><CartRecommendation /></div>}

                {/* PERBAIKAN: Teks footer jadi netral */}
                <p className="mt-5 text-xs font-bold text-center text-gray-500 leading-relaxed">
                  Dengan melanjutkan, Anda menyetujui Syarat & Ketentuan iStore.com. Pembayaran diproses secara aman & otomatis.
                </p>
              </div>
            </div>

          </div>
        )}
      </div>
      {editingSmm && smmProduct?.smm && (
        <SmmOrderDialog product={{ ...smmProduct, smm: smmProduct.smm }}
          previous={{ link: editingSmm.target_data ?? "", quantity: editingSmm.quantity }}
          onClose={() => setEditingSmm(null)}
          onAdd={(link, quantity) => {
            if (!addToCart({ ...toProductRow(smmProduct, link), smmQuantity: quantity })) return false;
            if (link !== editingSmm.target_data) removeFromCart(cartLineKey(editingSmm));
            setCartOpen(false);
            setEditingSmm(null);
            return true;
          }} />
      )}
      {editingTarget && targetProduct?.targetKind && (
        <DigitalTargetDialog
          product={{ ...targetProduct, targetKind: targetProduct.targetKind }} previous={editingTarget.targetCheck}
          onClose={() => setEditingTarget(null)}
          onConfirm={target => {
            replaceTarget(cartLineKey(editingTarget), target);
            setEditingTarget(null);
            setError(null);
          }}
        />
      )}
    </main>
  );
}
