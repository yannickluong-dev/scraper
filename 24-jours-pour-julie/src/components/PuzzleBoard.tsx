"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Celebration from "./Celebration";
import Snow from "./Snow";
import Logo from "./Logo";

export type PuzzleData = {
  cols: number;
  rows: number;
  hasImage: boolean;
  pieces: { position: number; unlocked: boolean; mediaId: string | null; day: number | null }[];
  unlockedCount: number;
  complete: boolean;
  fullImageMediaId: string | null;
  finalMessage: string | null;
};

function readSeen(): number[] {
  try {
    return JSON.parse(window.localStorage.getItem("j24-seen-pieces") || "[]");
  } catch {
    return [];
  }
}
function writeSeen(v: number[]) {
  try {
    window.localStorage.setItem("j24-seen-pieces", JSON.stringify(v));
  } catch {
    /* ignore */
  }
}

export default function PuzzleBoard({
  data,
  snowEnabled = true,
  animations = true,
  backHref = "/",
}: {
  data: PuzzleData;
  snowEnabled?: boolean;
  animations?: boolean;
  backHref?: string;
}) {
  const reduce = useReducedMotion();
  const animate = animations && !reduce;
  const [seen, setSeen] = useState<number[] | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [celebrate, setCelebrate] = useState(false);

  useEffect(() => {
    const s = readSeen();
    setSeen(s);
    writeSeen(data.pieces.filter((p) => p.unlocked).map((p) => p.position));
    if (data.complete) {
      let first = false;
      try {
        first = !window.localStorage.getItem("j24-final-revealed");
        window.localStorage.setItem("j24-final-revealed", "1");
      } catch {
        /* ignore */
      }
      const t = window.setTimeout(
        () => {
          setRevealed(true);
          if (first) setCelebrate(true);
        },
        first && animate ? 2200 : 0,
      );
      return () => window.clearTimeout(t);
    }
  }, [data, animate]);

  const replay = () => {
    setRevealed(false);
    setCelebrate(false);
    window.setTimeout(() => {
      setRevealed(true);
      setCelebrate(true);
    }, 900);
  };

  return (
    <div className={animations ? "" : "no-anim"}>
      <Snow enabled={snowEnabled} density={0.6} />
      <Celebration active={celebrate} duration={7000} />
      <main className="relative z-10 mx-auto w-full max-w-md px-4 safe-top safe-bottom">
        <nav className="pt-2 text-sm">
          <Link href={backHref} className="rounded-full bg-ivory/80 px-3.5 py-1.5 gold-border backdrop-blur">
            ← Calendrier
          </Link>
        </nav>
        <header className="mt-6 text-center">
          <Logo size={56} progress={data.unlockedCount} className="mx-auto mb-3" />
          <h1 className="gold-text text-4xl font-semibold italic">Le puzzle</h1>
          <p className="mt-2 text-sm text-cocoa/80">
            {data.complete
              ? "Toutes les pièces sont réunies."
              : `${data.unlockedCount} pièce${data.unlockedCount > 1 ? "s" : ""} sur 24 — chaque enveloppe ouverte en révèle une nouvelle.`}
          </p>
        </header>

        <div className="paper relative mx-auto mt-6 overflow-hidden rounded-3xl p-2.5 gold-border">
          <div className="relative grid aspect-[2/3] w-full gap-[2px]" style={{ gridTemplateColumns: `repeat(${data.cols}, 1fr)`, gridTemplateRows: `repeat(${data.rows}, 1fr)` }}>
            {data.pieces.map((p) => {
              const isNew = seen !== null && p.unlocked && !seen.includes(p.position);
              return (
                <div key={p.position} className="relative overflow-hidden rounded-[3px] bg-cream">
                  {p.unlocked ? (
                    <motion.div
                      className="h-full w-full"
                      initial={animate && isNew ? { opacity: 0, scale: 1.6, rotate: -12 } : false}
                      animate={{ opacity: 1, scale: 1, rotate: 0 }}
                      transition={{ duration: 0.9, delay: 0.3, type: "spring", bounce: 0.35 }}
                    >
                      {p.mediaId ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={`/api/media/${p.mediaId}`} alt={`Pièce ${p.position + 1}`} className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-champagne-light to-champagne text-sm text-cocoa-dark">
                          <span aria-hidden>♥</span>
                        </div>
                      )}
                    </motion.div>
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#efe4d2] to-[#e4d3b8]">
                      <span aria-hidden className="font-display text-lg text-cocoa/25">?</span>
                    </div>
                  )}
                </div>
              );
            })}

            <AnimatePresence>
              {data.complete && revealed && data.fullImageMediaId && (
                <motion.img
                  key="full"
                  src={`/api/media/${data.fullImageMediaId}`}
                  alt="Notre photo de famille"
                  className="absolute inset-0 h-full w-full rounded-[3px] object-cover"
                  initial={animate ? { opacity: 0, filter: "blur(12px)" } : false}
                  animate={{ opacity: 1, filter: "blur(0px)" }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 1.8 }}
                />
              )}
            </AnimatePresence>
          </div>
        </div>

        <AnimatePresence>
          {data.complete && revealed && data.finalMessage && (
            <motion.div
              initial={animate ? { opacity: 0, y: 20 } : false}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: animate ? 1.2 : 0, duration: 1 }}
              className="mt-8 text-center"
            >
              <p className="font-display text-2xl leading-snug italic text-cocoa-dark">« {data.finalMessage} »</p>
              <button type="button" onClick={replay} className="mt-6 text-sm text-cocoa/80 underline underline-offset-4">
                Revivre la révélation
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {!data.complete && (
          <p className="mt-8 text-center font-display text-base italic text-cocoa/80">
            L&apos;image complète se dévoilera une fois les 24 enveloppes ouvertes…
          </p>
        )}
      </main>
    </div>
  );
}
