"use client";
import { useCallback, useEffect, useState, useRef } from "react";
import { ArrowRight, LockKeyhole } from "lucide-react";
import { Dashboard } from "@/components/dashboard";
import { PortalData } from "./client";
import "./portal.css";

function Logo() {
  return (
    <div className="mithra-logo">
      <svg width="32" height="32" viewBox="0 0 36 36" fill="none" aria-hidden="true">
        <rect width="36" height="36" rx="10" fill="#49dec6" />
        <path d="M8 25V11L18 21L28 11V25" stroke="#062725" strokeWidth="3.5" strokeLinejoin="round" />
      </svg>
      MITHRA
    </div>
  );
}
const request = (data: unknown) =>
  fetch("/api/session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });

export default function Portal() {
  const [rows, setRows] = useState<Record<string, unknown[]> | null>(null),
    [ready, setReady] = useState(false),
    [busy, setBusy] = useState(false),
    [error, problem] = useState("");
  const seq = useRef(0);
  const refresh = useCallback(async () => {
    const id = ++seq.current;
    try {
      const r = await fetch("/api/session", { cache: "no-store" });
      if (id !== seq.current) return;
      if (r.status === 401) {
        setRows(null);
        return;
      }
      if (!r.ok) throw Error();
      const body = await r.json();
      if (id === seq.current) {
        setRows(body);
        problem("");
      }
    } catch {
      problem("Veriler yüklenemedi. Lütfen sayfayı yenileyin.");
    } finally {
      setReady(true);
    }
  }, []);
  useEffect(() => {
    const start = window.setTimeout(refresh, 0);
    window.addEventListener("mithra-refresh", refresh);
    return () => {
      clearTimeout(start);
      window.removeEventListener("mithra-refresh", refresh);
    };
  }, [refresh]);
  const logged = !!rows;
  useEffect(() => {
    if (!logged) return;
    const handle = setInterval(() => {
      if (!document.hidden) void refresh();
    }, 60000);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(handle);
      window.removeEventListener("focus", refresh);
    };
  }, [logged, refresh]);
  if (!ready)
    return (
      <div className="grid min-h-screen place-items-center">
        <Logo />
      </div>
    );
  if (!rows)
    return (
      <main className="ops portal-login subtle-grid">
        <form
          className="box"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            problem("");
            try {
              const password = new FormData(e.currentTarget).get("password");
              const r = await request({ password });
              if (r.ok) {
                await refresh();
              } else
                problem(
                  r.status === 401
                    ? "Giriş kodunu kontrol edin."
                    : "Giriş tamamlanamadı. Bağlantıyı kontrol edin.",
                );
            } catch {
              problem("Sunucuya ulaşılamadı.");
            } finally {
              setBusy(false);
            }
          }}
        >
          <Logo />
          <div className="mt-9 mb-6">
            <h1>Operasyon merkezi</h1>
            <p className="muted mt-2">Dört mağaza · Ortak destek hattı</p>
          </div>
          <label className="grid gap-2">
            Yönetici giriş kodu
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              className="input"
              required
              placeholder="Giriş kodunuzu girin"
            />
          </label>
          {error && (
            <p role="alert" className="danger mt-3">
              {error}
            </p>
          )}
          <button disabled={busy} className="primary w-full mt-4">
            {busy ? "Kontrol ediliyor…" : "Giriş yap"} <ArrowRight size={16} />
          </button>
          <div className="muted mt-6 flex items-center gap-2">
            <LockKeyhole size={14} /> Sadece yetkili yönetici erişebilir
          </div>
        </form>
      </main>
    );
  async function logout() {
    try {
      if (!(await request({ logout: true })).ok) throw Error();
      seq.current++;
      setRows(null);
      problem("");
    } catch {
      problem("Çıkış yapılamadı. Tekrar deneyin.");
    }
  }
  return (
    <PortalData.Provider value={rows}>
      {error && (
        <p className="bg-red-950 text-center p-2" role="alert">
          {error}
        </p>
      )}
      <Dashboard
        admin
        onLogout={logout}
        initialView={
          new URLSearchParams(window.location.search).get("view") === "connections"
            ? "connections"
            : "overview"
        }
      />
    </PortalData.Provider>
  );
}
