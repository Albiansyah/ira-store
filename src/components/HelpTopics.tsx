"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Search, ChevronDown, MessageSquare, ArrowRight } from "lucide-react";
import { helpTopics } from "@/lib/helpTopics";

export default function HelpTopics({ searchable = false, onNavigate }: { searchable?: boolean; onNavigate?: () => void }) {
  const [query, setQuery] = useState("");
  const [openItem, setOpenItem] = useState<string | null>(null);

  const results = useMemo(() => {
    if (!searchable) return helpTopics.slice(0, 6);
    const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) return helpTopics.slice(0, 5);
    return helpTopics.map(topic => {
      const source = `${topic.question} ${topic.answer} ${topic.keywords}`.toLowerCase();
      return { topic, score: terms.filter(term => source.includes(term)).length };
    }).filter(result => result.score).sort((a, b) => b.score - a.score).map(result => result.topic);
  }, [query, searchable]);

  const toggleItem = (question: string) => {
    setOpenItem(openItem === question ? null : question);
  };

  return (
    <div className="w-full">
      {/* ─── SEARCH BAR ─── */}
      {searchable && (
        <div className="relative mb-6">
          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-black">
            <Search className="h-5 w-5 font-bold" strokeWidth={2.5} />
          </div>
          <input 
            aria-label="Cari pertanyaan bantuan" 
            placeholder="Cari pembayaran, akun, pulsa..." 
            value={query} 
            onChange={event => setQuery(event.target.value)} 
            className="w-full pl-11 pr-4 py-3.5 bg-white border-2 border-black rounded-xl font-bold placeholder:text-gray-400 focus:outline-none focus:ring-0 focus:shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] focus:-translate-y-0.5 transition-all appearance-none"
          />
        </div>
      )}

      {/* ─── ACCORDION LIST ─── */}
      <div className="space-y-4">
        {results.map(topic => {
          const isOpen = openItem === topic.question;
          
          return (
            <div 
              key={topic.question} 
              className={`border-2 border-black rounded-xl overflow-hidden transition-all duration-200 ${
                isOpen ? "bg-white shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]" : "bg-white shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:-translate-y-0.5"
              }`}
            >
              <button
                onClick={() => toggleItem(topic.question)}
                aria-expanded={isOpen}
                className={`w-full flex items-center justify-between p-4 sm:p-5 text-left font-black uppercase tracking-tight text-sm sm:text-base transition-colors ${
                  isOpen ? "bg-yellow-300" : "bg-white hover:bg-gray-50"
                }`}
              >
                <span className="pr-4">{topic.question}</span>
                <div className={`p-1.5 border-2 border-black rounded-lg bg-white shrink-0 shadow-[1px_1px_0px_0px_rgba(0,0,0,1)] transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`}>
                  <ChevronDown size={18} strokeWidth={3} />
                </div>
              </button>
              
              {isOpen && (
                <div className="p-4 sm:p-5 border-t-2 border-black border-dashed bg-[#f4f4f0] animate-in slide-in-from-top-2 duration-200">
                  <p className="text-sm font-bold text-gray-700 leading-relaxed mb-4">
                    {topic.answer}
                  </p>
                  <Link 
                    href={topic.href} 
                    onClick={onNavigate}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-cyan-300 border-2 border-black font-black text-xs uppercase shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:bg-cyan-400 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all"
                  >
                    {topic.action} <ArrowRight size={14} strokeWidth={3} />
                  </Link>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* ─── EMPTY STATE ─── */}
      {!results.length && (
        <div className="mt-6 bg-cyan-100 border-2 border-black p-6 rounded-xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] text-center flex flex-col items-center">
          <MessageSquare className="w-10 h-10 text-black mb-3" strokeWidth={2.5} />
          <p className="font-black uppercase text-lg mb-1">Tidak Ditemukan</p>
          <p className="font-bold text-gray-600 text-sm mb-4">
            Belum ada jawaban untuk kata kunci "{query}". Kamu bisa mengirim laporan langsung ke tim kami.
          </p>
          <Link 
            href="/#tanya" 
            onClick={onNavigate}
            className="px-5 py-2.5 bg-yellow-400 border-2 border-black font-black uppercase text-sm shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:bg-yellow-500 active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all"
          >
            Hubungi Tim Support
          </Link>
        </div>
      )}
    </div>
  );
}