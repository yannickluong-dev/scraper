"use client";

import { useEffect, useMemo, useState } from "react";

/**
 * Compte à rebours basé sur l'heure du SERVEUR : on mesure l'écart avec l'horloge locale
 * au chargement, si bien que changer l'heure du téléphone ne change rien.
 * (Et de toute façon, le déverrouillage est vérifié côté serveur.)
 */
export default function Countdown({ target, serverNow, onDone }: { target: string; serverNow: string; onDone?: () => void }) {
  const offset = useMemo(() => new Date(serverNow).getTime() - Date.now(), [serverNow]);
  const targetMs = new Date(target).getTime();
  const [remaining, setRemaining] = useState(() => Math.max(0, targetMs - (Date.now() + offset)));

  useEffect(() => {
    let fired = false;
    const id = window.setInterval(() => {
      const r = Math.max(0, targetMs - (Date.now() + offset));
      setRemaining(r);
      if (r === 0 && !fired) {
        fired = true;
        // Petite marge pour laisser le serveur franchir minuit.
        window.setTimeout(() => onDone?.(), 1500);
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [targetMs, offset, onDone]);

  const s = Math.floor(remaining / 1000);
  const days = Math.floor(s / 86400);
  const hours = Math.floor((s % 86400) / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  const seconds = s % 60;
  const units = [
    ...(days > 0 ? [{ v: days, l: days > 1 ? "jours" : "jour" }] : []),
    { v: hours, l: "h" },
    { v: minutes, l: "min" },
    { v: seconds, l: "s" },
  ];

  return (
    <div className="flex items-end justify-center gap-3" role="timer" aria-live="off">
      {units.map((u) => (
        <div key={u.l} className="text-center">
          <div className="min-w-[3.2rem] rounded-xl bg-ivory px-2 py-2 font-display text-2xl tabular-nums text-cocoa-dark gold-border">
            {String(u.v).padStart(2, "0")}
          </div>
          <div className="mt-1 text-[0.7rem] uppercase tracking-widest text-cocoa/75">{u.l}</div>
        </div>
      ))}
    </div>
  );
}
