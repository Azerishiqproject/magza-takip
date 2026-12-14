"use client";
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from "firebase/auth";
import { useEffect, useState } from "react";
import { Dashboard } from "@/components/dashboard";
import { auth } from "@/lib/firebase";
import { ArrowRight, ShieldCheck } from "lucide-react";
import "@/operations/operations.css";

export default function Home() {
  const [role, setRole] = useState("loading"),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(
    () =>
      onAuthStateChanged(auth, async (user) => {
        if (!user) {
          setRole("");
          return;
        }
        try {
          const claim = (await user.getIdTokenResult()).claims.role;
          if (auth.currentUser !== user) return;
          if (claim === "admin" || claim === "agent") {
            setRole(claim);
            return;
          }
          await signOut(auth);
        } catch {
          setRole("");
          setError("Oturum doğrulanamadı.");
        }
      }),
    [],
  );
  async function login(email: string, password: string) {
    setBusy(true);
    setError("");
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch {
      setError("Giriş yapılamadı. Test sunucusunu ve hesap bilgilerini kontrol edin.");
    } finally {
      setBusy(false);
    }
  }
  if (role === "loading") return <p className="p-8">Mithra açılıyor…</p>;
  if (role) return <Dashboard key={auth.currentUser?.uid} admin={role === "admin"} />;
  return (
    <main className="ops min-h-screen grid place-items-center p-5 subtle-grid">
      <form
        className="box grid gap-4 w-full max-w-sm"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          void login(String(f.get("email")), String(f.get("password")));
        }}
      >
        <div className="flex items-center gap-2 font-bold tracking-widest">
          <span className="rounded-lg bg-teal-400 text-slate-950 px-2 py-1">M</span> MITHRA
        </div>
        <h1>Operasyon merkezi</h1>
        <p className="muted">Dört mağaza · Ortak destek hattı</p>
        <label>
          E-posta
          <input className="input" name="email" type="email" required autoComplete="username" />
        </label>
        <label>
          Parola
          <input className="input" name="password" type="password" required autoComplete="current-password" />
        </label>
        <button className="primary" disabled={busy}>
          Giriş yap <ArrowRight size={15} />
        </button>
        <div className="flex gap-2 items-center text-amber-200">
          <ShieldCheck size={15} /> Yerel önizleme · Örnek veriler
        </div>
        <div className="flex gap-2">
          {["admin", "agent"].map((r) => (
            <button
              key={r}
              type="button"
              className="soft grow"
              disabled={busy}
              onClick={() => login(r + "@mithra.test", "Mithra-Test-26")}
            >
              {r === "admin" ? "Yönetici" : "Çalışan"} olarak dene
            </button>
          ))}
        </div>
        {error && <p role="alert">{error}</p>}
      </form>
    </main>
  );
}
