"use client";

import { useEffect } from "react";
import { motion } from "motion/react";

export default function Letter({ text, signature, onClose, animate = true }: { text: string; signature: string; onClose: () => void; animate?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const [first, ...rest] = text.split("\n");
  return (
    <motion.div
      className="fixed inset-0 z-50 overflow-y-auto bg-cocoa-dark/55 backdrop-blur-sm"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="letter-title"
    >
      <div className="flex min-h-full items-start justify-center px-4 pb-10 pt-[max(1.25rem,env(safe-area-inset-top))] sm:items-center">
        <motion.div
          initial={animate ? { y: 80, opacity: 0, rotate: -1.5 } : false}
          animate={{ y: 0, opacity: 1, rotate: 0 }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          className="paper relative w-full max-w-lg rounded-[24px] px-7 pb-9 pt-10 sm:px-10"
        >
          <p className="text-center text-xs uppercase tracking-[0.3em] text-cocoa/70">Lettre d'introduction</p>
          <h2 id="letter-title" className="mt-6 font-display text-2xl italic text-cocoa-dark">
            {first}
          </h2>
          <div className="letter-text mt-4 text-[1.05rem] leading-[1.85] text-cocoa">{rest.join("\n").trim()}</div>
          <p className="mt-8 text-right font-display text-xl italic text-cocoa-dark">{signature ? `— ${signature} ♥` : "♥"}</p>
          <button type="button" onClick={onClose} className="btn-primary mt-8 w-full rounded-full py-3.5">
            Découvrir mon calendrier
          </button>
        </motion.div>
      </div>
    </motion.div>
  );
}
