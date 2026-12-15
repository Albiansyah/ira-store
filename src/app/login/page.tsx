"use client";

import { FormEvent, Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { KeyRound, Mail, Lock, ShieldCheck, Eye, EyeOff, User } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";

export default function LoginPage() {
  return (
    <Suspense fallback={<main className="min-h-screen p-8">Memuat akun...</main>}>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const router = useRouter();
  const next = useSearchParams().get("next");
  const fromCheckout = next === "checkout";
  const destination = fromCheckout ? "/checkout" : next === "orders" ? "/account/orders" : "/account";
  const [signup, setSignup] = useState(fromCheckout);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  
  // State untuk toggle mata password
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (!next) return;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) router.replace(destination);
    });
    return () => subscription.unsubscribe();
  }, [destination, next, router]);

  async function sendAccountEmail(form: HTMLFormElement) {
    const email = String(new FormData(form).get("identity") ?? "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setFeedback("Masukkan alamat email akun kamu.");
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: new URL("/reset-password", window.location.origin).href,
      });
      setFeedback(error ? "Email belum bisa dikirim. Silakan coba lagi." : "Cek kotak masuk dan folder spam email kamu.");
    } catch {
      setFeedback("Email belum bisa dikirim. Silakan coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  async function authenticate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const identity = String(form.get("identity")).trim();
    const password = String(form.get("password"));
    
    setBusy(true);
    setFeedback("");
    
    try {
      // 1. JIKA BUKAN SIGNUP (LOGIN), COBA CEK ADMIN DULU
      if (!signup && !next) {
        const adminRes = await fetch("/api/admin/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username: identity, password }),
        });

        if (adminRes.ok) {
          // Jika API Admin merespon OK, langsung lempar ke dashboard admin
          router.replace("/admin/dashboard");
          return;
        }
      }

      // 2. JIKA BUKAN ADMIN ATAU SEDANG SIGNUP, LOGIN VIA SUPABASE (USER)
      const credentials = { email: identity, password };
      
      // PERBAIKAN: Tangkap juga nilai 'data' dari Supabase
      const { data, error } = signup
        ? await supabase.auth.signUp({
          ...credentials,
          options: fromCheckout ? { emailRedirectTo: new URL("/checkout", window.location.origin).href } : undefined,
        })
        : await supabase.auth.signInWithPassword(credentials);
        
      if (error) {
        setFeedback(signup ? "Pendaftaran gagal. Cek email atau coba lagi." : "Email/Username atau password salah.");
      } else if (data.session) {
        // PERBAIKAN: Jika ada session (berarti login sukses / signup tanpa confirm email)
        // Langsung arahkan ke dashboard
        router.replace(destination);
      } else if (signup) {
        // Fallback: Jika session kosong (karena confirm email menyala kembali)
        setFeedback("Akun sudah dibuat, tetapi belum mendapatkan sesi masuk. Hubungi bantuan jika kamu belum bisa masuk.");
      }
    } catch {
      setFeedback("Terjadi kesalahan sistem.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#f4f4f0] py-12 px-4 flex items-center justify-center">
      <div className="w-full max-w-sm bg-white border-[3px] border-black p-6 sm:p-8 rounded-2xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
        
        <div className="text-center mb-6">
          <div className="w-16 h-16 bg-cyan-300 border-[3px] border-black rounded-xl flex items-center justify-center mx-auto mb-4 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] rotate-3">
            <KeyRound size={28} className="text-black" strokeWidth={2.5} />
          </div>
          <h1 className="text-3xl font-black uppercase tracking-tight">
            {signup ? "Daftar Akun" : "Masuk iStore"}
          </h1>
          {fromCheckout && <p className="mt-2 text-sm font-bold text-gray-600">Gunakan akun untuk melanjutkan checkout dan mengakses produk di Pesanan Saya.</p>}
        </div>

        <form className="space-y-4" onSubmit={authenticate}>
          {/* INPUT IDENTITY (EMAIL / USERNAME) */}
          <div>
            <label className="block text-sm font-black uppercase mb-1.5">
              {signup ? "Email" : "Email atau Username"}
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                {signup ? <Mail size={18} className="text-gray-500" strokeWidth={2.5} /> : <User size={18} className="text-gray-500" strokeWidth={2.5} />}
              </div>
              <input 
                name="identity" 
                type={signup ? "email" : "text"} // Jika login, bisa teks biasa (username admin)
                required 
                placeholder={signup ? "nama@email.com" : "Masukkan email atau username"}
                className="w-full pl-11 pr-3 py-3 bg-[#f4f4f0] border-2 border-black rounded-lg font-bold focus:outline-none focus:shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] focus:bg-white transition-all placeholder:text-gray-400"
              />
            </div>
          </div>

          {/* INPUT PASSWORD */}
          <div>
            <label className="block text-sm font-black uppercase mb-1.5">Kata Sandi</label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                <Lock size={18} className="text-gray-500" strokeWidth={2.5} />
              </div>
              <input 
                name="password" 
                type={showPassword ? "text" : "password"} 
                required 
                placeholder="••••••••"
                className="w-full pl-11 pr-11 py-3 bg-[#f4f4f0] border-2 border-black rounded-lg font-bold focus:outline-none focus:shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] focus:bg-white transition-all placeholder:text-gray-400"
              />
              {/* TOMBOL MATA PASSWORD */}
              <button 
                type="button" 
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 pr-4 flex items-center text-gray-500 hover:text-black focus:outline-none"
                title={showPassword ? "Sembunyikan sandi" : "Tampilkan sandi"}
              >
                {showPassword ? <EyeOff size={18} strokeWidth={2.5} /> : <Eye size={18} strokeWidth={2.5} />}
              </button>
            </div>
          </div>

          <button 
            disabled={busy} 
            className="w-full py-3 mt-2 bg-yellow-400 border-2 border-black font-black uppercase shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:bg-yellow-500 active:translate-y-1 active:shadow-none transition-all disabled:opacity-50"
          >
            {busy ? "Memproses..." : signup ? "Daftar Sekarang" : "Masuk"}
          </button>
          <div className="flex flex-wrap gap-3">
            {!signup && (
              <button type="button" disabled={busy} onClick={event => {
                if (event.currentTarget.form) void sendAccountEmail(event.currentTarget.form);
              }} className="text-sm font-bold underline">Lupa kata sandi</button>
            )}

          </div>
        </form>

        <div className="text-center mt-5">
          <button 
            type="button"
            onClick={() => { setSignup(!signup); setFeedback(""); }} 
            className="text-sm font-bold text-gray-600 hover:text-black underline decoration-2 underline-offset-4 transition-colors"
          >
            {signup ? "Sudah punya akun? Masuk" : "Belum punya akun? Daftar"}
          </button>
        </div>

        {feedback && (
          <div className="mt-4 p-3 bg-red-100 border-2 border-black rounded-lg flex items-start gap-2 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
            <ShieldCheck className="w-4 h-4 shrink-0 text-black mt-0.5" />
            <p className="text-sm font-bold text-black leading-tight">{feedback}</p>
          </div>
        )}
      </div>
    </main>
  );
}
