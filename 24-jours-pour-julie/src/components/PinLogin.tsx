"use client";

import { useRef, useState } from "react";
import { motion } from "motion/react";
import Snow from "./Snow";
import Sparkles from "./Sparkles";

export default function PinLogin({ title, snowEnabled }: { title: string; snowEnabled: boolean }) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  async function submit(code: string) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: code }),
      });
      if (res.ok) {
        window.location.replace("/");
        return;
      }
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Une erreur est survenue.");
      setShakeKey((k) => k + 1);
      setPin("");
      inputRef.current?.focus();
    } catch {
      setError("Impossible de se connecter. Vérifie ta connexion internet.");
    } finally {
      setBusy(false);
    }
  }

  function onChange(v: string) {
    const digits = v.replace(/\D/g, "").slice(0, 4);
    setPin(digits);
    if (error) setError(null);
    if (digits.length === 4) void submit(digits);
  }

  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center px-6 safe-top safe-bottom">
      <Snow enabled={snowEnabled} />
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.9, ease: "easeOut" }}
        className="paper relative z-10 w-full max-w-sm rounded-[28px] px-7 pb-9 pt-10 text-center gold-border"
      >
        <Sparkles count={4} />
        <div aria-hidden className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-cream text-2xl gold-border">
          ❄
        </div>
        <h1 className="gold-text text-[2rem] leading-tight font-semibold italic">{title}</h1>
        <p className="mt-3 text-sm text-cocoa/80">Entre ton code secret pour ouvrir ton calendrier.</p>

        <form
          className="mt-8"
          onSubmit={(e) => {
            e.preventDefault();
            if (pin.length === 4) void submit(pin);
          }}
        >
          <label htmlFor="pin" className="sr-only">
            Code secret à 4 chiffres
          </label>
          <div key={shakeKey} className={`relative mx-auto w-fit ${shakeKey ? "anim-shake" : ""}`} onClick={() => inputRef.current?.focus()}>
            <div className="flex gap-3" aria-hidden>
              {[0, 1, 2, 3].map((i) => {
                const filled = i < pin.length;
                const current = i === pin.length;
                return (
                  <div
                    key={i}
                    className={`flex h-16 w-14 items-center justify-center rounded-2xl border bg-ivory text-2xl transition-all ${
                      current ? "border-cocoa/60 shadow-[0_0_0_3px_rgba(212,180,131,0.35)]" : "border-gold/50"
                    }`}
                  >
                    {filled ? <span className="h-3.5 w-3.5 rounded-full bg-cocoa" /> : null}
                  </div>
                );
              })}
            </div>
            <input
              ref={inputRef}
              id="pin"
              name="pin"
              type="password"
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete="off"
              maxLength={4}
              autoFocus
              value={pin}
              disabled={busy}
              onChange={(e) => onChange(e.target.value)}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              aria-describedby="pin-error"
            />
          </div>
          <p id="pin-error" role="alert" aria-live="assertive" className="mt-5 min-h-[3rem] text-sm italic text-rose-deep">
            {error}
          </p>
          <button type="submit" disabled={busy || pin.length !== 4} className="btn-primary mt-1 w-full rounded-full py-3.5 text-base font-medium">
            {busy ? "Ouverture…" : "Ouvrir mon calendrier"}
          </button>
        </form>
      </motion.div>
      <p className="relative z-10 mt-8 font-display text-sm italic text-cocoa/70">24 jours de toi, de nous et de demain.</p>
    </main>
  );
}
