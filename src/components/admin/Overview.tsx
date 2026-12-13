"use client";

import { useMemo } from "react";
import type { ReactNode } from "react";

type Order = { id: string; created_at: string; status: string; total_price: number };
const rupiah = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });
const days = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "Asia/Jakarta" });
const dateKey = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: "Asia/Jakarta" });

export default function Overview({ orders, links }: { orders: Order[]; links: ReactNode }) {
  const totals = useMemo(() => {
    const today = new Date();
    const buckets = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(today.getTime() - (6 - index) * 86400000);
      return { key: dateKey.format(date), label: days.format(date), count: 0 };
    });
    const byDay = new Map(buckets.map(day => [day.key, day]));
    for (const order of orders) {
      const date = new Date(order.created_at);
      if (Number.isNaN(date.getTime())) continue;
      const day = byDay.get(dateKey.format(date));
      if (day) day.count++;
    }
    return buckets;
  }, [orders]);

  const maximum = Math.max(1, ...totals.map(day => day.count));

  return (
    <section className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
      
      {/* ─── CHART SECTION ─── */}
      <div className="bg-white border-4 border-black rounded-2xl p-6 sm:p-8 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]">
        <div className="mb-8">
          <h2 className="text-2xl font-black uppercase">Pesanan 7 Hari Terakhir</h2>
          <p className="text-sm font-bold text-gray-500 mt-1">Jumlah pesanan per hari (WIB)</p>
        </div>
        
        <div className="flex items-end justify-between gap-3 sm:gap-4 h-64 pt-8 pb-2">
          {totals.map(day => {
            const heightPercent = day.count === 0 ? 5 : (day.count / maximum) * 100;
            return (
              <div key={day.key} className="flex flex-col items-center flex-1 h-full justify-end group">
                {/* Angka di atas batang */}
                <span className="font-black text-sm mb-2 group-hover:-translate-y-1 transition-transform">
                  {day.count}
                </span>
                
                {/* Batang Grafik */}
                <div 
                  className="w-full max-w-[48px] bg-yellow-300 border-2 border-black rounded-t-md shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] group-hover:bg-yellow-400 transition-colors"
                  style={{ height: `${heightPercent}%` }}
                  aria-hidden="true" 
                />
                
                {/* Label Tanggal */}
                <span className="text-xs font-bold text-gray-600 mt-3 whitespace-nowrap">
                  {day.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* ─── RECENT ORDERS SECTION ─── */}
      <div className="bg-white border-4 border-black rounded-2xl p-6 sm:p-8 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] flex flex-col">
        <h2 className="text-2xl font-black uppercase mb-6">Pesanan Terbaru</h2>
        
        {orders.length === 0 ? (
          <div className="flex-1 flex items-center justify-center p-8 bg-gray-50 border-2 border-black border-dashed rounded-xl">
            <p className="font-black uppercase text-gray-400">Belum ada pesanan</p>
          </div>
        ) : (
          <div className="space-y-3 mb-6">
            {orders.slice(0, 5).map(order => (
              <div key={order.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-[#f4f4f0] border-2 border-black rounded-xl hover:bg-gray-100 transition-colors group">
                <a 
                  href={`/admin/orders/${encodeURIComponent(order.id)}`}
                  className="font-mono text-xs font-bold text-black bg-cyan-300 px-2 py-1 border-2 border-black rounded-md shadow-[1px_1px_0px_0px_rgba(0,0,0,1)] truncate max-w-[180px] block"
                  title={order.id}
                >
                  #{order.id.slice(0, 8)}...
                </a>
                <strong className="text-lg font-black text-black">
                  {rupiah.format(order.total_price)}
                </strong>
              </div>
            ))}
          </div>
        )}

        <div className="mt-auto pt-4 border-t-2 border-black border-dashed">
          <div className="flex flex-wrap gap-2">{links}</div>
        </div>
      </div>

    </section>
  );
}