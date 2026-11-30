"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import Snow from "./Snow";
import DayTile, { type TileDay } from "./DayTile";
import DayReveal from "./DayReveal";
import Countdown from "./Countdown";
import Letter from "./Letter";
import Sparkles from "./Sparkles";
import Logo from "./Logo";

export type CalendarData = {
  settings: {
    applicationTitle: string;
    recipientName: string;
    subtitle: string;
    welcomeMessage: string;
    introductionLetter: string;
    signature: string;
    timezone: string;
    snowEnabled: boolean;
    animationsEnabled: boolean;
    musicEnabled: boolean;
    musicUrl: string | null;
    chapters: { title: string; subtitle: string }[];
  };
  days: TileDay[];
  openedCount: number;
  availableCount: number;
  nextUnlock: { day: number; at: string } | null;
  serverNow: string;
};

const ROMAN = ["I", "II", "III", "IV"];

function safeStorage(action: "get" | "set", key: string, value = "1"): string | null {
  try {
    if (action === "get") return window.localStorage.getItem(key);
    window.localStorage.setItem(key, value);
  } catch {
    /* navigation privée */
  }
  return null;
}

export default function Home({ data }: { data: CalendarData }) {
  const router = useRouter();
  const { settings, days } = data;
  const [openDay, setOpenDay] = useState<TileDay | null>(null);
  const [letterOpen, setLetterOpen] = useState(false);
  const anim = settings.animationsEnabled;

  // La lettre s'affiche automatiquement lors de la toute première visite.
  useEffect(() => {
    if (!safeStorage("get", "j24-letter-seen")) {
      setLetterOpen(true);
      safeStorage("set", "j24-letter-seen");
    }
  }, []);

  const refresh = useCallback(() => router.refresh(), [router]);

  // Rafraîchit à la reprise de l'application (ex. le lendemain matin).
  useEffect(() => {
    const onVis = () => document.visibilityState === "visible" && router.refresh();
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [router]);

  const todayAvailable = days.find((d) => d.state === "available" && d.isToday) ?? days.filter((d) => d.state === "available").at(-1);
  const progress = Math.round((data.openedCount / 24) * 100);
  const allDone = data.openedCount >= 24;

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.replace("/connexion");
  }

  return (
    <div className={anim ? "" : "no-anim"}>
      <Snow enabled={settings.snowEnabled} />
      <main className="relative z-10 mx-auto w-full max-w-xl px-4 safe-top safe-bottom">
        <nav className="flex items-center justify-between pt-2 text-sm" aria-label="Navigation">
          <Link href="/puzzle" className="rounded-full bg-ivory/80 px-3.5 py-1.5 gold-border backdrop-blur">
            <span aria-hidden className="text-gold">✦</span> Puzzle
          </Link>
          <div className="flex items-center gap-2">
            {settings.musicUrl && <MusicToggle src={settings.musicUrl} />}
            <Link href="/cadeaux" className="rounded-full bg-ivory/80 px-3.5 py-1.5 gold-border backdrop-blur">
              <span aria-hidden className="text-gold">♥</span> Mes bons
            </Link>
          </div>
        </nav>

        <header className="relative mt-6 text-center">
          <motion.div
            initial={anim ? { opacity: 0, scale: 0.85 } : false}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.8 }}
            className="mb-4 flex justify-center"
          >
            <Logo size={78} progress={data.openedCount} title={`${data.openedCount} enveloppes ouvertes sur 24`} className="drop-shadow-[0_6px_14px_rgba(118,84,56,0.18)]" />
          </motion.div>
          <motion.h1
            initial={anim ? { opacity: 0, y: 16 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9 }}
            className="gold-text text-[2.6rem] leading-[1.05] font-semibold italic sm:text-5xl"
          >
            {settings.applicationTitle}
          </motion.h1>
          <motion.p
            initial={anim ? { opacity: 0 } : false}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.4, duration: 0.9 }}
            className="mt-3 font-display text-lg italic text-cocoa"
          >
            {settings.subtitle}
          </motion.p>
        </header>

        {/* Surprise du jour / compte à rebours */}
        <section className="paper relative mt-8 overflow-hidden rounded-3xl px-5 py-6 text-center gold-border" aria-label="Prochaine surprise">
          <Sparkles count={3} />
          {todayAvailable ? (
            <>
              <p className="font-display text-xl italic text-cocoa-dark">Une enveloppe t&apos;attend ✨</p>
              <button type="button" onClick={() => setOpenDay(todayAvailable)} className="btn-primary mt-4 rounded-full px-7 py-3 text-sm">
                Ouvrir le jour {todayAvailable.day}
              </button>
              {data.nextUnlock && (
                <p className="mt-4 text-xs text-cocoa/75">
                  Prochaine surprise le{" "}
                  {new Intl.DateTimeFormat("fr-FR", { timeZone: settings.timezone, day: "numeric", month: "long" }).format(new Date(data.nextUnlock.at))}
                </p>
              )}
            </>
          ) : data.nextUnlock ? (
            <>
              <p className="mb-4 font-display text-lg italic text-cocoa-dark">
                {data.availableCount === 0 ? "Ton calendrier s'ouvre dans" : `Prochaine surprise (jour ${data.nextUnlock.day}) dans`}
              </p>
              <Countdown target={data.nextUnlock.at} serverNow={data.serverNow} onDone={refresh} />
            </>
          ) : (
            <p className="font-display text-xl italic text-cocoa-dark">
              {allDone ? "Toutes les enveloppes sont ouvertes. Joyeux Noël, mon amour ♥" : "Toutes les surprises sont disponibles ♥"}
            </p>
          )}
        </section>

        {/* Progression */}
        <section className="mt-5 grid grid-cols-[1fr_auto] items-center gap-4 rounded-3xl bg-ivory/70 px-5 py-4 gold-border backdrop-blur" aria-label="Progression">
          <div>
            <div className="flex items-baseline justify-between text-sm">
              <span className="font-display italic">Ta progression</span>
              <span className="tabular-nums">
                <strong className="font-display text-lg">{data.openedCount}</strong> / 24
              </span>
            </div>
            <div
              className="mt-2 h-2.5 overflow-hidden rounded-full bg-cream gold-border"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={24}
              aria-valuenow={data.openedCount}
              aria-label="Enveloppes ouvertes"
            >
              <div className="h-full rounded-full bg-gradient-to-r from-gold to-champagne transition-all duration-700" style={{ width: `${progress}%` }} />
            </div>
          </div>
          <Link href="/puzzle" className="flex flex-col items-center rounded-2xl bg-cream px-3 py-2 text-xs gold-border">
            <PuzzleIcon />
            {allDone ? "Révélation" : "Puzzle"}
          </Link>
        </section>

        {/* Lettre */}
        <button
          type="button"
          onClick={() => setLetterOpen(true)}
          className="paper mt-5 flex w-full items-center gap-4 rounded-3xl px-5 py-4 text-left gold-border"
        >
          <span aria-hidden className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-cream text-2xl gold-border">
            ✉️
          </span>
          <span>
            <span className="block font-display text-lg italic text-cocoa-dark">Une lettre pour toi</span>
            <span className="block text-sm text-cocoa/80">{settings.welcomeMessage}</span>
          </span>
        </button>

        {/* Chapitres */}
        {settings.chapters.map((ch, i) => {
          const chapterDays = days.filter((d) => d.chapter === i + 1);
          if (!chapterDays.length) return null;
          const regular = chapterDays.filter((d) => d.day !== 24);
          const christmas = chapterDays.find((d) => d.day === 24);
          const remainder = regular.length % 3;
          return (
            <section key={i} className="mt-10" aria-labelledby={`ch-${i}`}>
              <div className="mb-4 text-center">
                <p className="text-[0.7rem] uppercase tracking-[0.35em] text-cocoa/70">Chapitre {ROMAN[i]}</p>
                <h2 id={`ch-${i}`} className="mt-1 text-2xl italic text-cocoa-dark">
                  {ch.title}
                </h2>
                {ch.subtitle && <p className="mt-0.5 text-sm italic text-cocoa/75">{ch.subtitle}</p>}
              </div>
              <div className="grid grid-cols-6 gap-3">
                {regular.map((d, idx) => {
                  // Centre la dernière ligne incomplète.
                  const lastRowStart = regular.length - remainder;
                  const offset = remainder === 2 && idx === lastRowStart ? "col-start-2" : remainder === 1 && idx === lastRowStart ? "col-start-3" : "";
                  return (
                    <div key={d.day} className={`col-span-2 ${offset}`}>
                      <DayTile d={d} tz={settings.timezone} onOpen={setOpenDay} index={d.day} />
                    </div>
                  );
                })}
                {christmas && (
                  <div className="col-span-6">
                    <DayTile d={christmas} tz={settings.timezone} onOpen={setOpenDay} big index={24} />
                  </div>
                )}
              </div>
            </section>
          );
        })}

        <footer className="mt-14 pb-4 text-center">
          <p className="font-display text-lg italic text-cocoa">24 jours de toi, de nous et de demain.</p>
          <button type="button" onClick={logout} className="mt-6 text-xs text-cocoa/70 underline underline-offset-4">
            Se déconnecter
          </button>
        </footer>
      </main>

      <AnimatePresence>
        {letterOpen && (
          <Letter key="letter" text={settings.introductionLetter} signature={settings.signature} animate={anim} onClose={() => setLetterOpen(false)} />
        )}
        {openDay && (
          <DayReveal
            key={`day-${openDay.day}`}
            day={openDay.day}
            mode="julie"
            alreadyOpened={openDay.state === "opened"}
            animations={anim}
            chapterTitle={settings.chapters[openDay.chapter - 1]?.title}
            onClose={() => {
              setOpenDay(null);
              refresh();
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function MusicToggle({ src }: { src: string }) {
  const ref = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  return (
    <>
      <audio ref={ref} src={src} loop preload="none" onPause={() => setPlaying(false)} onPlay={() => setPlaying(true)} />
      <button
        type="button"
        aria-pressed={playing}
        aria-label={playing ? "Couper la musique" : "Lancer la musique"}
        onClick={() => {
          const a = ref.current;
          if (!a) return;
          a.volume = 0.5;
          if (a.paused) void a.play().catch(() => {});
          else a.pause();
        }}
        className="rounded-full bg-ivory/80 px-3 py-1.5 gold-border backdrop-blur"
      >
        {playing ? "🔊" : "🎵"}
      </button>
    </>
  );
}

function PuzzleIcon() {
  return (
    <svg aria-hidden width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#b3976c" strokeWidth="1.5" strokeLinejoin="round">
      <path d="M4 7h3.5a2 2 0 1 1 4 0H15v3.5a2 2 0 1 1 0 4V18h-3.5a2 2 0 1 0-4 0H4v-3.5a2 2 0 1 0 0-4V7z" />
    </svg>
  );
}
