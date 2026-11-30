"use client";

import { useState } from "react";
import { inputCls } from "./AdminShell";

export default function AdminLogin() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await fetch("/api/auth/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (r.ok) {
        window.location.replace("/admin");
        return;
      }
      const data = await r.json().catch(() => ({}));
      setError(data.error || "Connexion impossible.");
    } catch {
      setError("Connexion impossible.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-dvh items-center justify-center px-5">
      <form onSubmit={submit} className="paper w-full max-w-sm rounded-3xl p-7 gold-border">
        <h1 className="text-center text-2xl italic text-cocoa-dark">Espace administrateur</h1>
        <p className="mt-2 text-center text-sm text-cocoa/80">24 jours pour Julie</p>
        <label className="mt-6 block">
          <span className="mb-1 block text-sm">Mot de passe</span>
          <input
            type="password"
            autoComplete="current-password"
            className={inputCls}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoFocus
          />
        </label>
        <p role="alert" className="mt-3 min-h-[1.25rem] text-sm text-rose-deep">
          {error}
        </p>
        <button type="submit" disabled={busy || !password} className="btn-primary mt-2 w-full rounded-full py-3">
          {busy ? "Connexion…" : "Se connecter"}
        </button>
      </form>
    </main>
  );
}
