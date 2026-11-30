"use client";

import { motion } from "motion/react";
import Sparkles from "./Sparkles";

export type TileDay = { day: number; chapter: number; state: "locked" | "available" | "opened"; unlockAt: string; isToday: boolean };

function shortDate(iso: string, tz: string) {
  return new Intl.DateTimeFormat("fr-FR", { timeZone: tz, day: "numeric", month: "short" }).format(new Date(iso));
}

export default function DayTile({ d, tz, onOpen, big = false, index = 0 }: { d: TileDay; tz: string; onOpen: (d: TileDay) => void; big?: boolean; index?: number }) {
  const christmas = d.day === 24;
  const locked = d.state === "locked";
  const available = d.state === "available";
  const opened = d.state === "opened";

  const label = locked
    ? `Jour ${d.day}, verrouillé jusqu'au ${shortDate(d.unlockAt, tz)}`
    : available
      ? `Jour ${d.day}, disponible — ouvrir`
      : `Jour ${d.day}, découvert — relire`;

  const base = "relative flex w-full flex-col items-center justify-center overflow-hidden rounded-2xl transition-transform active:scale-[0.97]";
  const style = locked
    ? "bg-ivory/60 text-cocoa/55 border border-gold/30"
    : available
      ? christmas
        ? "bg-gradient-to-br from-[#c9a774] via-[#ecd8b0] to-[#b08a55] text-cocoa-dark anim-glow"
        : "bg-gradient-to-br from-champagne-light via-ivory to-champagne text-cocoa-dark anim-glow"
      : christmas
        ? "bg-gradient-to-br from-[#e9d6b2] to-[#d4b483] text-cocoa-dark border border-gold/60"
        : "bg-ivory text-cocoa border border-gold/50";

  return (
    <motion.button
      type="button"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index * 0.03, 0.5), duration: 0.4 }}
      onClick={() => !locked && onOpen(d)}
      aria-disabled={locked}
      aria-label={label}
      className={`${base} ${style} ${big ? "aspect-[2.6] sm:aspect-[3.2]" : "aspect-square"} ${
        d.isToday && !locked ? "ring-2 ring-cocoa/70 ring-offset-2 ring-offset-cream" : ""
      } ${locked ? "cursor-not-allowed" : "cursor-pointer"}`}
    >
      {available && <Sparkles count={christmas ? 6 : 3} />}
      {d.isToday && !locked && (
        <span className="absolute left-1/2 top-1.5 -translate-x-1/2 rounded-full bg-cocoa px-2 py-0.5 text-[0.6rem] uppercase tracking-widest text-ivory">
          Aujourd&apos;hui
        </span>
      )}
      {christmas && big ? (
        <span className="flex items-center gap-3">
          <span aria-hidden className="text-3xl">★</span>
          <span className="text-left">
            <span className="block font-display text-4xl font-semibold leading-none">24</span>
            <span className="block font-display text-sm italic">Joyeux Noël</span>
          </span>
        </span>
      ) : (
        <span className={`font-display font-semibold leading-none ${big ? "text-4xl" : "text-[1.9rem]"}`}>{d.day}</span>
      )}
      <span className="mt-1.5 flex items-center gap-1 text-[0.68rem] uppercase tracking-wider">
        {locked && (
          <>
            <LockIcon /> {shortDate(d.unlockAt, tz)}
          </>
        )}
        {available && <span className="font-medium">Ouvre-moi</span>}
        {opened && (
          <>
            <span aria-hidden className="text-rose-deep">♥</span> Relire
          </>
        )}
      </span>
    </motion.button>
  );
}

function LockIcon() {
  return (
    <svg aria-hidden width="10" height="11" viewBox="0 0 10 11" fill="none">
      <rect x="1" y="4.5" width="8" height="6" rx="1.4" fill="currentColor" />
      <path d="M3 4.5V3a2 2 0 1 1 4 0v1.5" stroke="currentColor" strokeWidth="1.3" />
    </svg>
  );
}
