"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Package, Wallet, Zap, Star } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";

export default function DashboardOverviewPage() {
  const [email, setEmail] = useState("");
  const [stats, setStats] = useState({ orders: 0, pending: 0 });

  useEffect(() => {
    async function loadData() {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        setEmail(session.user.email || "Pelanggan");
        
        const { count: totalOrders } = await supabase.from("orders")
          .select("*", { count: "exact", head: true }).eq("user_id", session.user.id);
          
        const { count: pendingOrders } = await supabase.from("orders")
          .select("*", { count: "exact", head: true }).eq("user_id", session.user.id).neq("status", "completed");

        setStats({ orders: totalOrders || 0, pending: pendingOrders || 0 });
      }
    }
    loadData();
  }, []);

  return (
    <div className="space-y-6 sm:space-y-8">
      
      {/* HEADER SAPAAN (Bersih tanpa ikon aneh) */}
      <div className="bg-white border-4 border-black p-6 sm:p-8 rounded-3xl shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]">
        <h1 className="text-3xl sm:text-4xl font-black uppercase mb-2">Halo, {email.split('@')[0]}! 👋</h1>
        <p className="font-bold text-gray-600 text-lg max-w-lg">Selamat datang di Dashboard iStore. Mau cari produk digital apa hari ini?</p>
      </div>

      {/* STATISTIK CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
        <div className="bg-cyan-300 border-4 border-black p-6 rounded-2xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] flex justify-between items-center">
          <div>
            <p className="font-black uppercase text-sm mb-1">Total Pesanan</p>
            <h2 className="text-4xl font-black">{stats.orders}</h2>
          </div>
          <div className="bg-white p-3 border-2 border-black rounded-xl shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
            <Package size={28} strokeWidth={2.5} />
          </div>
        </div>

        <div className="bg-lime-300 border-4 border-black p-6 rounded-2xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] flex justify-between items-center">
          <div>
            <p className="font-black uppercase text-sm mb-1">Pesanan Diproses</p>
            <h2 className="text-4xl font-black">{stats.pending}</h2>
          </div>
          <div className="bg-white p-3 border-2 border-black rounded-xl shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
            <Zap size={28} strokeWidth={2.5} />
          </div>
        </div>
      </div>

      {/* BANNER CTA */}
      <div className="bg-purple-300 border-4 border-black p-6 sm:p-8 rounded-3xl shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] flex flex-col sm:flex-row items-center justify-between gap-6">
        <div>
          <h3 className="text-2xl font-black uppercase mb-2 flex items-center gap-2"><Star className="fill-black" /> Butuh Akses AI Premium?</h3>
          <p className="font-bold text-black/70">Dapatkan akses ChatGPT, Claude, dan API Key murah khusus reseller di katalog kami.</p>
        </div>
        <Link 
          href="/" 
          className="w-full sm:w-auto shrink-0 bg-white border-2 border-black px-6 py-3 font-black uppercase text-lg shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:bg-gray-50 active:translate-y-1 active:shadow-none transition-all flex items-center justify-center gap-2"
        >
          Lihat Katalog <ArrowRight size={20} strokeWidth={3} />
        </Link>
      </div>

      {/* MENU CEPAT */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
        <Link href="/account/orders" className="bg-white border-4 border-black p-6 rounded-2xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:bg-gray-50 active:translate-y-1 active:shadow-none transition-all group flex items-center justify-between">
          <div>
            <h4 className="font-black uppercase text-xl mb-1 group-hover:text-cyan-600">Cek Transaksi</h4>
            <p className="font-bold text-gray-500 text-sm">Lihat API Key & akun yang kamu beli.</p>
          </div>
          <div className="bg-gray-100 p-2 border-2 border-black rounded-lg">
            <ArrowRight size={24} strokeWidth={3} />
          </div>
        </Link>

        <Link href="/account/affiliate" className="bg-white border-4 border-black p-6 rounded-2xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:bg-gray-50 active:translate-y-1 active:shadow-none transition-all group flex items-center justify-between">
          <div>
            <h4 className="font-black uppercase text-xl mb-1 group-hover:text-yellow-600">Program Mitra</h4>
            <p className="font-bold text-gray-500 text-sm">Hasilkan uang dari link referral kamu.</p>
          </div>
          <div className="bg-gray-100 p-2 border-2 border-black rounded-lg">
            <Wallet size={24} strokeWidth={3} />
          </div>
        </Link>
      </div>

    </div>
  );
}