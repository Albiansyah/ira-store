"use client";

import { useState, useEffect } from "react";
import { X, Megaphone, Zap, ArrowRight, Timer } from "lucide-react";
import { communityUrl, StoreBanner, defaultBanner } from "@/lib/storeInfo";

export default function StorePromotion() {
  const [banner, setBanner] = useState<StoreBanner | null>(defaultBanner);
  const [isVisible, setIsVisible] = useState(true);
  const [timeLeft, setTimeLeft] = useState<string | null>(null);

  useEffect(() => {
    setBanner(defaultBanner);
  }, []);

  useEffect(() => {
    if (!banner?.ends_at || !banner.active) {
      setTimeLeft(null);
      return;
    }

    const calculateTime = () => {
      const difference = new Date(banner.ends_at!).getTime() - new Date().getTime();
      if (difference <= 0) {
        setTimeLeft("Berakhir!");
        return;
      }

      const days = Math.floor(difference / (1000 * 60 * 60 * 24));
      const hours = Math.floor((difference / (1000 * 60 * 60)) % 24);
      const minutes = Math.floor((difference / 1000 / 60) % 60);
      const seconds = Math.floor((difference / 1000) % 60);

      if (days > 0) setTimeLeft(`${days}h ${hours}j ${minutes}m`);
      else setTimeLeft(`${hours}j ${minutes}m ${seconds}d`);
    };

    calculateTime();
    const interval = setInterval(calculateTime, 1000);
    return () => clearInterval(interval);
  }, [banner]);

  if (!banner || !banner.active || !isVisible) return null;

  const isFlashSale = banner.kind === "flash_sale";
  const bgColor = isFlashSale ? "bg-red-500" : "bg-cyan-300";
  const textColor = isFlashSale ? "text-white" : "text-black";
  const BgIcon = isFlashSale ? Zap : Megaphone;
  const ctaLink = isFlashSale ? "/products" : communityUrl;
  const ctaText = isFlashSale ? "Ambil Promo" : "Gabung Telegram";

  return (
    <div className={`relative w-full ${bgColor} border-b-4 border-black transition-all duration-300`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-6">
        
        {/* Kiri: Ikon & Teks */}
        <div className="flex items-center gap-3 text-center sm:text-left">
          <div className={`hidden sm:flex shrink-0 items-center justify-center w-9 h-9 bg-white border-2 border-black rounded-lg shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] ${isFlashSale ? "animate-pulse" : ""}`}>
            <BgIcon size={18} className="text-black" strokeWidth={2.5} />
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3">
            <span className={`font-black uppercase text-sm tracking-tight ${textColor} ${isFlashSale ? "animate-pulse" : ""}`}>
              {banner.title}
            </span>
            <span className={`hidden sm:inline font-black ${isFlashSale ? "text-white/50" : "text-black/50"}`}>•</span>
            <span className={`text-xs font-bold ${isFlashSale ? "text-white/90" : "text-black/80"}`}>
              {banner.detail}
            </span>
          </div>
        </div>

        {/* Kanan: Countdown & Tombol Aksi */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0 w-full sm:w-auto justify-center sm:justify-end">
          {timeLeft && (
            <div className="flex items-center gap-1.5 bg-white border-2 border-black px-2.5 py-1 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
              <Timer size={14} className="text-black" strokeWidth={2.5} />
              <span className="font-black text-xs uppercase tabular-nums text-black">{timeLeft}</span>
            </div>
          )}

          <a
            href={ctaLink}
            target={isFlashSale ? "_self" : "_blank"}
            rel="noopener noreferrer"
            className={`flex items-center gap-1.5 px-4 py-1.5 bg-white border-2 border-black text-black font-black text-xs uppercase shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:bg-gray-100 active:translate-y-0.5 active:shadow-none transition-all ${isFlashSale ? "hover:bg-yellow-100" : ""}`}
          >
            {ctaText} <ArrowRight size={14} strokeWidth={3} />
          </a>

          <button
            onClick={() => setIsVisible(false)}
            className={`p-1.5 hover:bg-black/10 rounded-lg transition-colors ${textColor}`}
            aria-label="Tutup banner"
          >
            <X size={18} strokeWidth={3} />
          </button>
        </div>

      </div>
    </div>
  );
}