"use client";

import { Wrench, Server, Zap, Cpu, ShieldAlert } from "lucide-react";

export default function MaintenancePage() {
  return (
    <main className="min-h-screen bg-[#f4f4f0] flex items-center justify-center p-4 sm:p-8 relative overflow-hidden font-sans">
      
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
          50% { transform: translateY(-15px); }
          100% { transform: translateY(0px); }
        }
        @keyframes blink {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.3; }
        }
      `}} />

      {/* Dekorasi Background */}
      <div className="absolute top-0 left-0 w-64 h-64 bg-cyan-300 rounded-full blur-3xl opacity-40 animate-pulse" />
      <div className="absolute bottom-0 right-0 w-96 h-96 bg-yellow-300 rounded-full blur-3xl opacity-40 animate-pulse" />

      {/* ─── MAIN CARD (LEBAR) ─── */}
      <div className="bg-white border-4 border-black p-8 sm:p-12 lg:p-16 rounded-[2rem] shadow-[12px_12px_0px_0px_rgba(0,0,0,1)] max-w-6xl w-full relative z-10 flex flex-col lg:flex-row items-center gap-12 lg:gap-20">
        
        {/* KOLOM KIRI: Teks & Info */}
        <div className="flex-1 text-center lg:text-left space-y-6">
          <div className="inline-block bg-red-400 border-2 border-black px-4 py-1.5 rounded-lg font-black uppercase text-sm shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] -rotate-2">
            Sistem Sedang Diperbarui
          </div>
          
          <h1 className="text-5xl sm:text-6xl lg:text-7xl font-black uppercase tracking-tighter leading-[1.1]">
            Toko Sedang <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-black to-gray-500">Perawatan.</span>
          </h1>
          
          <p className="font-bold text-gray-600 text-lg sm:text-xl leading-relaxed max-w-xl mx-auto lg:mx-0">
            Kami sedang melakukan peningkatan sistem untuk memberikan pengalaman berbelanja yang lebih cepat dan aman. Silakan kembali beberapa saat lagi.
          </p>

          <div className="flex items-center justify-center lg:justify-start gap-3 pt-4">
            <div className="flex items-center gap-2 bg-gray-100 border-2 border-black px-4 py-2 rounded-xl font-bold text-sm">
              <div className="w-3 h-3 bg-green-500 rounded-full animate-ping" /> Server Status: Updating
            </div>
          </div>
        </div>

        {/* KOLOM KANAN: Animasi Server & Kunci Inggris */}
        <div className="flex-1 w-full max-w-md mx-auto relative h-[300px] sm:h-[400px] flex items-center justify-center">
          
          <div className="absolute inset-0 bg-cyan-100 rounded-full blur-3xl opacity-50 animate-pulse" />

          {/* Kotak Server Bergetar */}
          <div className="absolute inset-0 flex items-center justify-center" style={{ animation: 'shake 0.4s ease-in-out infinite' }}>
            <div className="w-48 h-64 bg-yellow-300 border-4 border-black rounded-2xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] flex flex-col items-center justify-center gap-6 relative z-10">
              <Server size={80} className="text-black" strokeWidth={2} />
              
              {/* Lampu Indikator */}
              <div className="flex gap-3">
                <div className="w-4 h-4 bg-green-500 rounded-full border-2 border-black" style={{ animation: 'blink 1s infinite' }} />
                <div className="w-4 h-4 bg-red-500 rounded-full border-2 border-black" style={{ animation: 'blink 0.5s infinite' }} />
                <div className="w-4 h-4 bg-blue-500 rounded-full border-2 border-black" style={{ animation: 'blink 1.5s infinite' }} />
              </div>
            </div>
          </div>

          {/* Kunci Inggris Memantul */}
          <div className="absolute -right-4 -top-8 animate-bounce z-20">
            <div className="bg-white border-4 border-black p-5 rounded-full shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] rotate-12">
              <Wrench size={56} className="text-black" strokeWidth={2.5} />
            </div>
          </div>

          {/* Percikan Api */}
          <Zap size={48} className="absolute -left-8 top-1/4 text-yellow-400 animate-ping z-20" fill="currentColor" />
          <Zap size={36} className="absolute right-0 bottom-1/4 text-red-500 animate-pulse z-20" fill="currentColor" />
          <Zap size={40} className="absolute left-10 bottom-0 text-cyan-400 animate-bounce z-20" fill="currentColor" />
          
          {/* Chip Melayang */}
          <Cpu size={36} className="absolute -left-12 bottom-1/2 text-purple-500" style={{ animation: 'float 3s ease-in-out infinite' }} />
        </div>

      </div>
    </main>
  );
}