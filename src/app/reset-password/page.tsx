"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";

export default function ResetPasswordPage() {
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || (event === "INITIAL_SESSION" && session)) setReady(true);
    });
    return () => subscription.unsubscribe();
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = String(new FormData(event.currentTarget).get("password") ?? "");
    setBusy(true);
    setError("");
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setSaved(true);
    } catch {
      setError("Kata sandi belum bisa disimpan. Coba lagi atau minta tautan baru.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen p-6 grid place-items-center bg-[#f4f4f0]">
      <section className="w-full max-w-sm rounded-xl border-2 border-black bg-white p-6">
        <h1 className="text-2xl font-black">Atur ulang kata sandi</h1>
        {saved ? <Link className="block mt-4 font-bold underline" href="/account">Kata sandi tersimpan. Buka akun.</Link> : ready ? (
          <form onSubmit={save} className="mt-4 space-y-4">
            <label htmlFor="new-password" className="block font-bold">Kata sandi baru</label>
            <input className="w-full rounded-lg border-2 border-black p-3" id="new-password" name="password"
              type="password" autoComplete="new-password" required minLength={8} />
            {error && <p role="alert">{error}</p>}
            <button disabled={busy} className="rounded-lg border-2 border-black bg-yellow-400 p-3 font-bold">
              {busy ? "Menyimpan..." : "Simpan kata sandi"}
            </button>
          </form>
        ) : <p className="mt-4">Buka tautan pemulihan dari email. <Link href="/login" className="underline">Kembali ke halaman masuk</Link></p>}
      </section>
    </main>
  );
}
