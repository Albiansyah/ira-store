"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { cartItemTotal, cartLineKey, useCart } from "@/context/CartContext";
import { isGameCategory } from "@/lib/productCategories";
import { toProductRow } from "@/lib/publicCatalog";
import type { Recommendation } from "@/lib/cartRecommendations";

const rupiah = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });

export function CartRecommendation({ onNavigate }: { onNavigate?: () => void }) {
  const { cart, lastAdded, catalog, addToCart } = useCart();
  const [rules, setRules] = useState<Recommendation[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/store/cart-recommendations", { signal: controller.signal, cache: "no-store" })
      .then(response => response.ok ? response.json() : [])
      .then(data => { if (!controller.signal.aborted) setRules(data); })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const source = lastAdded && cart.some(item => cartLineKey(item) === cartLineKey(lastAdded))
    ? lastAdded : cart.at(-1);
  const productCategory = catalog?.find(product => product.id === source?.productId)?.category;
  const sourceType = source?.productType === "ppob" && isGameCategory(productCategory, source.name)
    ? "games" : source?.productType;
  const candidates = [sourceType, sourceType === "ai_subscription" ? "ai" : null, "*"];
  const rule = candidates.map(key => rules.find(item => item.source === key))
    .find(item => item && (!item.product_id || (!cart.some(line => line.productId === item.product_id) &&
      catalog?.some(product => product.id === item.product_id))));
  if (!source) return null;
  if (!rule) {
    return <Link href="/products" onClick={onNavigate} className="font-bold underline underline-offset-4">Lanjut belanja di katalog</Link>;
  }

  const product = catalog?.find(item => item.id === rule.product_id);
  const href = product ? `/products?product=${encodeURIComponent(product.id)}` : `/products?category=${encodeURIComponent(rule.category ?? "")}`;
  return (
    <section className="rounded-xl border-2 border-black bg-cyan-100 p-4 space-y-2">
      <h3 className="font-black break-words">{rule.title}</h3>
      {rule.detail && <p className="text-sm break-words">{rule.detail}</p>}
      {product && <p className="text-sm font-bold">{product.name} ? {rupiah.format(product.price)}{product.productType === "smm" ? " / 1.000" : ""}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <Link href={href} onClick={onNavigate} className="min-h-11 inline-flex items-center font-bold underline underline-offset-4">
          {product ? "Lihat Produk" : "Jelajahi Kategori"}
        </Link>
        {product && !["ppob", "smm"].includes(product.productType) && (
          <button type="button" className="min-h-11 px-3 rounded-lg border-2 border-black bg-white font-bold"
            onClick={() => setError(addToCart(toProductRow(product)) ? "" : "Produk belum bisa ditambahkan. Periksa stoknya.")}>
            Tambah ke Keranjang
          </button>
        )}
      </div>
      {error && <p role="alert" className="text-sm font-bold text-red-700">{error}</p>}
    </section>
  );
}

export default function CartPanel() {
  const path = usePathname();
  const { cartOpen, setCartOpen, cart, lastAdded, totalItems, totalPrice } = useCart();
  useEffect(() => {
    if (!cartOpen) return;
    function close(event: KeyboardEvent) {
      if (event.key === "Escape") setCartOpen(false);
    }
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [cartOpen, setCartOpen]);

  if (!cartOpen || path.startsWith("/admin")) return null;
  const latest = lastAdded && cart.find(item => cartLineKey(item) === cartLineKey(lastAdded));
  return (
    <aside aria-label="Ringkasan keranjang"
      className="fixed z-[70] inset-x-3 bottom-3 sm:left-auto sm:right-5 sm:bottom-5 sm:w-[28rem] max-h-[min(75dvh,44rem)] overflow-auto bg-white p-4 sm:p-5 space-y-4 border-2 border-black rounded-2xl shadow-[5px_5px_0px_0px_#000]">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-black">Keranjang ({totalItems})</h2>
          {latest && <p role="status" className="font-bold text-sm text-emerald-800">{latest.name} sudah di keranjang.</p>}
        </div>
        <button type="button" onClick={() => setCartOpen(false)} aria-label="Tutup ringkasan keranjang"
          className="grid place-items-center shrink-0 w-11 h-11 border-2 border-black rounded-lg">
          <X size={20} />
        </button>
      </div>
      {cart.length > 0 ? (
        <>
          <ul className="space-y-2 max-h-32 overflow-auto">
            {cart.map(item => (
              <li key={cartLineKey(item)} className="flex flex-wrap justify-between gap-x-3 text-sm">
                <span className="min-w-0 break-words">{item.name} ? {item.quantity}{item.target_data && ` ? ${item.target_data}`}</span>
                <strong className="shrink-0">{rupiah.format(cartItemTotal(item))}</strong>
              </li>
            ))}
          </ul>
          <div className="flex justify-between gap-2 border-t border-black pt-3 font-black">
            <span>Total</span><span>{rupiah.format(totalPrice)}</span>
          </div>
          <CartRecommendation onNavigate={() => setCartOpen(false)} />
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setCartOpen(false)} className="min-h-11 px-3 border-2 border-black rounded-lg font-bold">Lanjut Belanja</button>
            <Link href="/checkout" onClick={() => setCartOpen(false)}
              className="min-h-11 px-3 flex flex-1 items-center justify-center border-2 border-black rounded-lg bg-yellow-400 font-black">
              {path === "/checkout" ? "Kembali ke Checkout" : "Checkout"}
            </Link>
          </div>
        </>
      ) : <Link href="/products" onClick={() => setCartOpen(false)} className="font-bold underline">Lihat Katalog</Link>}
    </aside>
  );
}
