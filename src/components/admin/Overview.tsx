"use client";

import React, { useMemo } from "react";

interface OverviewProps {
  orders: any[];
  links: React.ReactNode;
}

export default function Overview({ orders, links }: OverviewProps) {
  // 1. Hitung data 7 hari terakhir
  const chartData = useMemo(() => {
    const days = [];
    const today = new Date();
    
    // Mundur 7 hari dari hari ini
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      
      const dateString = d.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
      const dayOrders = orders.filter(o => {
        const orderDate = new Date(o.created_at);
        return orderDate.getDate() === d.getDate() && 
               orderDate.getMonth() === d.getMonth() && 
               orderDate.getFullYear() === d.getFullYear();
      });
      
      days.push({
        label: dateString,
        count: dayOrders.length
      });
    }
    return days;
  }, [orders]);

  const maxCount = Math.max(...chartData.map(d => d.count), 5); // Minimal skala 5

  // 2. Ambil 5 pesanan terbaru
  const recentOrders = useMemo(() => {
    return [...orders]
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, 5);
  }, [orders]);

  return (
    // Gunakan flex-col untuk HP, lg:flex-row untuk Desktop. min-w-0 mencegah offside.
    <div className="flex flex-col lg:flex-row gap-6 lg:gap-8 w-full min-w-0">
      
      {/* BAGIAN KIRI: DIAGRAM */}
      <div className="flex-1 w-full min-w-0 flex flex-col">
        <div className="mb-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase">PESANAN 7 HARI TERAKHIR</h2>
          <p className="text-sm font-bold text-gray-500 mt-1">Jumlah pesanan per hari (WIB)</p>
        </div>
        
        {/* Container Chart dengan tinggi pasti agar tidak melayang */}
        <div className="w-full h-[250px] sm:h-[300px] flex items-end justify-between gap-1 sm:gap-2 mt-auto pb-4 border-b-2 border-black border-dashed relative">
          {chartData.map((day, idx) => {
            const heightPercent = Math.max((day.count / maxCount) * 100, 5); // Minimal 5% tinggi untuk bar kosong
            
            return (
              <div key={idx} className="flex flex-col items-center justify-end flex-1 h-full group">
                {/* Angka di atas bar */}
                <span className="font-black text-xs sm:text-sm mb-1 opacity-100 transition-opacity">
                  {day.count}
                </span>
                {/* Bar */}
                <div 
                  className="w-full max-w-[40px] bg-yellow-400 border-[3px] border-black rounded-t-md transition-all duration-500 group-hover:bg-yellow-500"
                  style={{ height: `${heightPercent}%` }}
                />
                {/* Label Tanggal */}
                <span className="font-bold text-[10px] sm:text-xs text-gray-600 mt-2 whitespace-nowrap">
                  {day.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* BAGIAN KANAN: PESANAN TERBARU */}
      <div className="w-full lg:w-[350px] shrink-0 flex flex-col min-w-0">
        <h2 className="text-xl sm:text-2xl font-black uppercase mb-6">PESANAN TERBARU</h2>
        
        <div className="flex flex-col gap-3 w-full min-w-0">
          {recentOrders.length === 0 ? (
            <p className="font-bold text-gray-500 text-sm">Belum ada pesanan.</p>
          ) : (
            recentOrders.map((order) => (
              <div 
                key={order.id} 
                className="w-full bg-white border-[3px] border-black rounded-xl px-4 py-3 flex justify-between items-center shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] min-w-0 gap-2"
              >
                <div className="bg-cyan-300 border-2 border-black px-2 py-1 rounded-md text-xs font-bold font-mono truncate max-w-[120px] sm:max-w-[150px]">
                  #{order.id.slice(0, 8)}...
                </div>
                <span className="font-black text-sm sm:text-base whitespace-nowrap">
                  Rp {(order.total_price || 0).toLocaleString("id-ID")}
                </span>
              </div>
            ))
          )}
        </div>

        {/* Garis putus-putus pemisah */}
        <div className="w-full border-t-2 border-black border-dashed my-6"></div>
        
        {/* Tombol Links */}
        <div className="w-full">
          {links}
        </div>
      </div>

    </div>
  );
}