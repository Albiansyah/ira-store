"use client";

import Link from "next/link";
import { Wrench, Server, Zap, ShieldAlert, Cpu } from "lucide-react";

export default function MaintenancePage() {
  return (
    <main className="min-h-screen bg-[#f4f4f0] flex items-center justify-center p-4 overflow-hidden relative font-sans">
      
      {/* ─── CUSTOM ANIMATION STYLES ─── */}
      <style dangerouslySetInnerHTML={{__html: `
        @keyframes shake {
          0% { transform: translate(1px, 1px) rotate(0deg); }
          10% { transform: translate(-1px, -2px) rotate(-1deg); }
          20% { transform: translate(-3px, 0px) rotate(1deg); }
          30% { transform: translate(3px, 2px) rotate(0deg); }
          40% { transform: translate(1px, -1px) rotate(1deg); }
          50% { transform: translate(-1px, 2px) rotate(-1deg); }
          60% { transform: translate(-3px, 1px) rotate(0deg); }
          70% { transform: translate(3px, 1px) rotate(-1deg); }
          80% { transform: translate(-1px, -1px) rotate(1deg); }
          90% { transform: translate(1px, 2px) rotate(0deg); }
          100% { transform: translate(1px, -2px) rotate(-1deg); }
        }
        @keyframes float {
          0% { transform: translateY(0px); }
          50% { transform: translateY(-10px); }
          100% { transform: translateY(0px); }
        }
        @keyframes blink {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.3; }
        }
      `}} />

      {/* ─── BACKGROUND DECORATIONS ─── */}
      <div className="absolute top-10 left-10 w-24 h-24 bg-cyan-300 rounded-full blur-3xl opacity-50 animate-pulse" />
      <div className="absolute bottom-10 right-10 w-32 h-32 bg-yellow-300 rounded-full blur-3xl opacity-50 animate-pulse" />
      <div className="absolute top-1/2 left-1/4 w-16 h-16 bg-purple-300 rounded-full blur-2xl opacity-50 animate-pulse" />

      {/* ─── MAIN CARD ─── */}
      <div className="bg-white border-4 border-black p-8 sm:p-12 rounded-3xl shadow-[12px_12px_0px_0px_rgba(0,0,0,1)] max-w-xl w-full text-center relative z-10">
        
        {/* ─── ANIMASI ROBOT/SERVER DIBENERIN ─── */}
        <div className="relative w-64 h-56 mx-auto mb-8 flex items-center justify-center">
          
          {/* Efek Glow di belakang */}
          <div className="absolute inset-0 bg-cyan-300 rounded-full blur-2xl opacity-30 animate-pulse" />

          {/* Kotak Server yang bergetar (Shaking) */}
          <div className="absolute inset-0 flex items-center justify-center" style={{ animation: 'shake 0.4s ease-in-out infinite' }}>
            <div className="w-32 h-40 bg-yellow-300 border-4 border-black rounded-xl shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] flex flex-col items-center justify-center gap-4 relative z-10">
              <Server size={48} className="text-black" strokeWidth={2.5} />
              
              {/* Lampu indikator server */}
              <div className="flex gap-2">
                <div className="w-3 h-3 bg-green-500 rounded-full border-2 border-black" style={{ animation: 'blink 1s infinite' }} />
                <div className="w-3 h-3 bg-red-500 rounded-full border-2 border-black" style={{ animation: 'blink 0.5s infinite' }} />
                <div className="w-3 h-3 bg-blue-500 rounded-full border-2 border-black" style={{ animation: 'blink 1.5s infinite' }} />
              </div>
            </div>
          </div>

          {/* Kunci Inggris (Wrench) yang memantul */}
          <div className="absolute -right-2 -top-4 animate-bounce z-20">
            <div className="bg-white border-4 border-black p-3 rounded-full shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] rotate-12">
              <Wrench size={32} className="text-black" strokeWidth={2.5} />
            </div>
          </div>

          {/* Percikan Api / Listrik (Sparks) */}
          <Zap size={36} className="absolute -left-4 top-1/2 text-yellow-400 animate-ping z-20" fill="currentColor" />
          <Zap size={24} className="absolute right-0 bottom-8 text-red-500 animate-pulse z-20" fill="currentColor" />
          <Zap size={28} className="absolute left-8 bottom-0 text-cyan-400 animate-bounce z-20" fill="currentColor" />
          
          {/* Chip yang melayang */}
          <Cpu size={24} className="absolute -left-8 top-4 text-purple-500" style={{ animation: 'float 3s ease-in-out infinite' }} />
        </div>

        {/* ─── TEKS ─── */}
        <h1 className="text-3xl sm:text-4xl font-black uppercase mb-4 tracking-tight leading-tight">
          Toko Sedang <br className="hidden sm:block" /> Perawatan
        </h1>
        
        <p className="font-bold text-gray-600 mb-8 text-sm sm:text-base leading-relaxed">
          Kami sedang melakukan pembaruan sistem untuk memberikan pengalaman yang lebih baik. 
          <br className="hidden sm:block" />
          Silakan kembali beberapa saat lagi.
        </p>

        {/* ─── TOMBOL ADMIN ─── */}
        <div className="border-t-4 border-black border-dashed pt-6">
          <p className="text-xs font-bold text-gray-400 mb-3 uppercase">Hanya untuk Administrator</p>
          <Link 
            href="/login" 
            className="inline-flex items-center gap-2 px-6 py-3 bg-black text-white font-black uppercase text-sm rounded-xl shadow-[3px_3px_0px_0px_rgba(0,0,0,0.3)] hover:-translate-y-1 hover:shadow-[5px_5px_0px_0px_rgba(0,0,0,0.3)] transition-all"
          >
            <ShieldAlert size={18} /> Login
          </Link>
        </div>
        
      </div>
    </main>
  );
}