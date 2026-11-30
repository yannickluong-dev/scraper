"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { surpriseTypeIcon, surpriseTypeLabel } from "@/lib/content";
import Snow from "./Snow";

export type Voucher = { day: number; title: string; message: string; description: string; type: string; redeemedAt: string | null };

export default function Vouchers({ initial, snowEnabled }: { initial: Voucher[]; snowEnabled: boolean }) {
  const [items, setItems] = useState(initial);
  const [busy, setBusy] = useState<number | null>(null);

  async function toggle(v: Voucher) {
    setBusy(v.day);
    const redeemed = !v.redeemedAt;
    const r = await fetch(`/api/vouchers/${v.day}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ redeemed }),
    });
    if (r.ok) setItems((all) => all.map((x) => (x.day === v.day ? { ...x, redeemedAt: redeemed ? new Date().toISOString() : null } : x)));
    setBusy(null);
  }

  return (
    <>
      <Snow enabled={snowEnabled} density={0.5} />
      <main className="relative z-10 mx-auto w-full max-w-md px-4 safe-top safe-bottom">
        <nav className="pt-2 text-sm">
          <Link href="/" className="rounded-full bg-ivory/80 px-3.5 py-1.5 gold-border backdrop-blur">
            ← Calendrier
          </Link>
        </nav>
        <header className="mt-6 text-center">
          <h1 className="gold-text text-4xl font-semibold italic">Mes bons cadeaux</h1>
          <p className="mt-2 text-sm text-cocoa/80">À utiliser quand tu le souhaites. Il suffit de me les montrer.</p>
        </header>

        {items.length === 0 ? (
          <p className="paper mt-8 rounded-3xl p-8 text-center font-display italic gold-border">
            Tes bons cadeaux et expériences apparaîtront ici au fil des enveloppes ouvertes…
          </p>
        ) : (
          <ul className="mt-8 space-y-4">
            {items.map((v, i) => (
              <motion.li
                key={v.day}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.06 }}
                className={`paper relative overflow-hidden rounded-3xl gold-border ${v.redeemedAt ? "opacity-70" : ""}`}
              >
                <div className="flex">
                  <div className="flex w-20 shrink-0 flex-col items-center justify-center border-r border-dashed border-gold/60 bg-cream/70 py-5">
                    <span aria-hidden className="text-2xl">{surpriseTypeIcon(v.type)}</span>
                    <span className="mt-1 font-display text-sm">Jour {v.day}</span>
                  </div>
                  <div className="flex-1 p-4">
                    <p className="text-[0.65rem] uppercase tracking-widest text-cocoa/70">{surpriseTypeLabel(v.type)}</p>
                    <h2 className="mt-0.5 text-xl italic text-cocoa-dark">{v.title}</h2>
                    {v.description && <p className="letter-text mt-1.5 text-sm leading-relaxed">{v.description}</p>}
                    <button
                      type="button"
                      disabled={busy === v.day}
                      onClick={() => toggle(v)}
                      className={`mt-3 rounded-full px-4 py-1.5 text-xs ${v.redeemedAt ? "bg-cream gold-border" : "btn-primary"}`}
                    >
                      {v.redeemedAt ? "✓ Utilisé — annuler" : "Marquer comme utilisé"}
                    </button>
                  </div>
                </div>
                {v.redeemedAt && (
                  <span className="absolute right-3 top-3 rotate-12 rounded border-2 border-rose-deep/70 px-2 py-0.5 text-[0.65rem] font-semibold uppercase tracking-widest text-rose-deep">
                    Utilisé
                  </span>
                )}
              </motion.li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
