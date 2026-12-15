"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { targetKinds, type TargetCheck, type TargetKind } from "@/lib/digitalTargets";

type Props = {
  product: { id: string; name: string; targetKind: TargetKind };
  previous?: TargetCheck;
  onConfirm: (target: TargetCheck) => void;
  onClose: () => void;
};

export default function DigitalTargetDialog({ product, previous, onConfirm, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const request = useRef<AbortController | null>(null);
  const [input, setInput] = useState(previous?.input ?? "");
  const [zone, setZone] = useState(previous?.zone ?? "");
  const [preview, setPreview] = useState<TargetCheck | null>(null);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => { request.current?.abort(); dialog?.close(); };
  }, []);

  async function check(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (working) return;
    if (preview) { onConfirm(preview); return; }
    setWorking(true);
    setError("");
    const controller = new AbortController();
    request.current = controller;
    try {
      const response = await fetch("/api/products/target", {
        method: "POST", signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: product.id, input, zone }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Tujuan belum bisa dicek");
      setPreview(result);
    } catch (error) {
      if (!controller.signal.aborted) setError(error instanceof Error ? error.message : "Tujuan belum bisa dicek");
    } finally {
      if (!controller.signal.aborted) setWorking(false);
    }
  }

  const label = product.targetKind === "mlbb" || product.targetKind === "freefire" ? "User ID Game"
    : product.targetKind === "pln" ? "Nomor meter atau ID pelanggan" : "Nomor HP";
  return (
    <dialog ref={ref} aria-labelledby="target-title" onCancel={event => { event.preventDefault(); onClose(); }}
      className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-md overflow-auto rounded-xl border-4 border-black bg-white p-5 backdrop:bg-black/50">
      <form onSubmit={check} className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div><h2 id="target-title" className="text-xl font-black">{product.name}</h2><p>{targetKinds[product.targetKind]}</p></div>
          <button type="button" className="min-h-11 px-2 font-bold underline" onClick={onClose}>Tutup</button>
        </div>
        <label className="block font-bold">{label}
          <input autoFocus name="target" type="text" inputMode="numeric" autoComplete="off" required maxLength={32}
            className="mt-1 w-full rounded-lg border-2 border-black px-3 py-2 text-base"
            disabled={working} value={input} onChange={event => { setInput(event.target.value); setPreview(null); }} />
        </label>
        {product.targetKind === "mlbb" && <label className="block font-bold">Zone ID
          <input name="zone" type="text" inputMode="numeric" required maxLength={8} disabled={working}
            className="mt-1 w-full rounded-lg border-2 border-black px-3 py-2 text-base"
            value={zone} onChange={event => { setZone(event.target.value); setPreview(null); }} />
        </label>}
        {preview && <div role="status" className="rounded-lg border-2 border-black bg-emerald-100 p-3">
          <p className="font-black">{preview.destination}{preview.nickname ? " ? " + preview.nickname : ""}</p>
          <p>{preview.note}</p>
        </div>}
        {error && <p role="alert" className="font-bold text-red-700">{error}</p>}
        <button type="submit" disabled={working}
          className="min-h-11 w-full rounded-lg border-2 border-black bg-yellow-400 px-3 font-black">
          {working ? "Memeriksa..." : preview ? "Konfirmasi Tujuan" : "Cek Tujuan"}
        </button>
      </form>
    </dialog>
  );
}
