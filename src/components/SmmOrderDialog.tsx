"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { smmLineTotal, smmTarget, type SmmPublic } from "@/lib/smmPricing";

type Props = {
  product: { name: string; price: number; smm: SmmPublic };
  previous?: { link: string; quantity: number };
  onAdd: (link: string, quantity: number) => boolean;
  onClose: () => void;
};
const rupiah = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });

export default function SmmOrderDialog({ product, previous, onAdd, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [link, setLink] = useState(previous?.link ?? "");
  const [quantity, setQuantity] = useState(String(previous?.quantity ?? product.smm.min));
  const [error, setError] = useState("");
  const count = Number(quantity);
  const validCount = Number.isSafeInteger(count) && count >= product.smm.min && count <= product.smm.max;
  useEffect(() => {
    const current = dialog.current;
    current?.showModal();
    return () => current?.close();
  }, []);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const target = smmTarget(link, product.smm.domain);
    if (!target || !validCount) {
      setError("Periksa tautan dan jumlah pesanan.");
      return;
    }
    if (!onAdd(target, count)) setError("Layanan berubah. Tutup dan coba lagi dari katalog.");
  }
  return (
    <dialog ref={dialog} aria-labelledby="smm-order-title" onCancel={event => { event.preventDefault(); onClose(); }}
      className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-md overflow-auto rounded-xl border-4 border-black bg-white p-5 backdrop:bg-black/50">
      <form className="space-y-4" onSubmit={submit}>
        <div className="flex items-start justify-between gap-3">
          <h2 id="smm-order-title" className="text-xl font-black">{product.name}</h2>
          <button type="button" className="min-h-11 px-2 font-bold underline" onClick={onClose}>Tutup</button>
        </div>
        <label className="block font-bold">Tautan target {product.smm.domain}
          <input type="url" autoFocus required name="smm-link" maxLength={1500} value={link}
            className="mt-1 w-full rounded-lg border-2 border-black p-2 text-base"
            onChange={event => setLink(event.target.value)} />
        </label>
        <label className="block font-bold">Jumlah ({product.smm.min.toLocaleString("id-ID")}?{product.smm.max.toLocaleString("id-ID")})
          <input type="number" name="smm-quantity" required min={product.smm.min} max={product.smm.max} step={1} value={quantity}
            className="mt-1 w-full rounded-lg border-2 border-black p-2 text-base"
            onChange={event => setQuantity(event.target.value)} />
        </label>
        <p className="font-bold">Total: {validCount ? rupiah.format(smmLineTotal(product.price, count)) : "?"}</p>
        {error && <p role="alert" className="font-bold text-red-700">{error}</p>}
        <button type="submit" className="min-h-11 w-full rounded-lg border-2 border-black bg-yellow-400 font-black">Tambah ke Keranjang</button>
      </form>
    </dialog>
  );
}
