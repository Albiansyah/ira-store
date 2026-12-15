"use client";

import { useState } from "react";
import { BookOpen, Boxes, Cpu, LayoutTemplate, Mail, Smartphone } from "lucide-react";

const icons = { 
  gmail: Mail, 
  ebook: BookOpen, 
  template: LayoutTemplate, 
  ppob: Smartphone, 
  ai: Cpu, 
  ai_subscription: Cpu,
  app: Smartphone // Tambahan untuk app
};

export const productLabels: Record<string, string> = {
  gmail: "Akun email", 
  ebook: "E-book", 
  template: "Template", 
  ppob: "Pulsa & PPOB",
  ai: "Produk AI", 
  ai_subscription: "Langganan AI", 
  app: "Aplikasi",
  smm: "SMM",
};

// Warna background Neobrutalism per kategori
const bgColors: Record<string, string> = {
  gmail: "bg-red-300",
  ebook: "bg-blue-300",
  template: "bg-purple-300",
  ppob: "bg-green-300",
  ai: "bg-cyan-300",
  ai_subscription: "bg-yellow-300",
  app: "bg-orange-300",
};

export default function ProductMark({ type, image, className = "" }: { type: string; image?: string | null; className?: string }) {
  const [failed, setFailed] = useState<string | null>(null);
  const Icon = icons[type as keyof typeof icons] ?? Boxes;
  const source = image && failed !== image ? image : null;
  
  // Cek apakah ini dipakai sebagai preview gambar besar di card
  const productPreview = className.includes("ist-card-preview") || className.includes("ist-product-image") || className.includes("w-full h-full");
  
  // Jika ini preview card besar dan tidak ada gambar, biarkan parent yang menangani (return null)
  if (productPreview && !source) return null;

  // Jika ada gambar (baik preview besar maupun thumbnail kecil)
  if (source) {
    return (
      <span className={`block overflow-hidden ${className}`}>
        <img 
          key={source} 
          loading="lazy" 
          alt="" 
          src={source} 
          className="w-full h-full object-cover" 
          onError={() => setFailed(source)} 
        />
      </span>
    );
  }

  // Jika tidak ada gambar (Fallback Icon dengan gaya Neobrutalism)
  return (
    <span 
      className={`inline-flex items-center justify-center border-2 border-black rounded-lg shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] shrink-0 ${bgColors[type] || "bg-gray-200"} ${className}`}
    >
      <Icon size={24} strokeWidth={2.5} className="text-black" aria-hidden="true" />
    </span>
  );
}