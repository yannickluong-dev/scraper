"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import MediaView, { type MediaItem } from "./MediaView";
import Celebration from "./Celebration";
import { surpriseTypeIcon, surpriseTypeLabel } from "@/lib/content";

type Content = {
  day: number;
  chapter: number;
  title: string;
  message: string;
  surpriseDescription: string;
  surpriseType: string;
  externalUrl: string | null;
  media: MediaItem[];
  openedAt: string | null;
};

type OpenResult = {
  newlyOpened: boolean;
  piece: { position: number; mediaId: string | null } | null;
  openedCount: number;
  total: number;
};

type Props = {
  day: number;
  /** "julie" : enregistre l'ouverture. "preview" : aperçu administrateur, aucune progression. */
  mode: "julie" | "preview";
  alreadyOpened?: boolean;
  animations?: boolean;
  chapterTitle?: string;
  onClose: () => void;
};

const ROMAN = ["", "I", "II", "III", "IV"];

export default function DayReveal({ day, mode, alreadyOpened = false, animations = true, chapterTitle, onClose }: Props) {
  const reduce = useReducedMotion();
  const animate = animations && !reduce;
  const [content, setContent] = useState<Content | null>(null);
  const [result, setResult] = useState<OpenResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [stage, setStage] = useState<"sealed" | "opening" | "revealed">(alreadyOpened || !animate ? "revealed" : "sealed");
  const closeRef = useRef<HTMLButtonElement>(null);
  const isChristmas = day === 24;

  useEffect(() => {
    let cancelled = false;
    const url = mode === "preview" ? `/api/admin/calendar/${day}` : `/api/calendar/${day}`;
    fetch(url, { cache: "no-store" })
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error || "Impossible d'ouvrir cette surprise.");
        if (!cancelled) setContent(data);
      })
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [day, mode]);

  const recordOpening = useCallback(async () => {
    if (mode !== "julie") return;
    try {
      const r = await fetch(`/api/calendar/${day}/open`, { method: "POST" });
      const data = await r.json();
      if (r.ok) setResult(data);
    } catch {
      /* la progression sera resynchronisée au prochain chargement */
    }
  }, [day, mode]);

  // Une case déjà découverte : on ne rejoue pas l'enveloppe, mais on synchronise la pièce.
  useEffect(() => {
    if (alreadyOpened) void recordOpening();
  }, [alreadyOpened, recordOpening]);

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

  function openEnvelope() {
    if (stage !== "sealed") return;
    setStage("opening");
    void recordOpening();
    window.setTimeout(() => setStage("revealed"), 1700);
  }

  // Sans animation : enregistrement immédiat.
  useEffect(() => {
    if (!alreadyOpened && !animate) void recordOpening();
  }, [alreadyOpened, animate, recordOpening]);

  useEffect(() => {
    if (stage === "revealed") closeRef.current?.focus();
  }, [stage]);

  const d = (s: number) => (animate && !alreadyOpened ? s : 0);
  const showPiece = mode === "julie" && result?.piece;

  return (
    <motion.div
      className="fixed inset-0 z-50 overflow-y-auto bg-cocoa-dark/55 backdrop-blur-sm"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      role="dialog"
      aria-modal="true"
      aria-label={`Surprise du jour ${day}`}
    >
      <Celebration active={isChristmas && stage === "revealed" && animate && !alreadyOpened} duration={6000} />
      <div className="flex min-h-full items-start justify-center px-4 pb-10 pt-[max(1.25rem,env(safe-area-inset-top))] sm:items-center">
        <div className="relative w-full max-w-md">
          <div className="mb-3 flex items-center justify-between text-ivory">
            <span className="font-display text-sm italic opacity-90">
              {mode === "preview" ? "Aperçu administrateur" : chapterTitle ? `Chapitre ${ROMAN[content?.chapter ?? 0] ?? ""} · ${chapterTitle}` : ""}
            </span>
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              className="rounded-full bg-ivory/15 px-4 py-2 text-sm text-ivory backdrop-blur hover:bg-ivory/25"
            >
              Fermer
            </button>
          </div>

          {error && (
            <div className="paper rounded-3xl p-8 text-center">
              <p className="font-display text-xl italic">{error}</p>
            </div>
          )}

          <AnimatePresence mode="wait">
            {!error && stage !== "revealed" && (
              <motion.div key="envelope" exit={{ opacity: 0, scale: 0.9, y: 40 }} transition={{ duration: 0.4 }}>
                <Envelope day={day} christmas={isChristmas} opening={stage === "opening"} onOpen={openEnvelope} ready={!!content} />
              </motion.div>
            )}

            {!error && stage === "revealed" && content && (
              <motion.article
                key="content"
                initial={animate ? { opacity: 0, y: 60, scale: 0.96 } : false}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                className={`paper relative overflow-hidden rounded-[28px] px-6 pb-8 pt-8 sm:px-8 ${isChristmas ? "ring-2 ring-champagne" : ""}`}
              >
                <div className="text-center">
                  <p className="text-xs uppercase tracking-[0.3em] text-cocoa/70">{isChristmas ? "24 décembre · Noël" : `Jour ${day}`}</p>
                  <motion.blockquote
                    initial={animate ? { opacity: 0, y: 12 } : false}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: d(0.3), duration: 0.8 }}
                    className="mt-4 font-display text-[1.6rem] leading-snug italic text-cocoa-dark"
                  >
                    « {content.message} »
                  </motion.blockquote>
                </div>

                <motion.div
                  initial={animate ? { opacity: 0, y: 16 } : false}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: d(1.4), duration: 0.7 }}
                  className="mt-7"
                >
                  <div className="mx-auto mb-5 h-px w-24 bg-gradient-to-r from-transparent via-gold to-transparent" />
                  <div className="text-center">
                    <span className="inline-flex items-center gap-2 rounded-full bg-cream px-3 py-1 text-xs uppercase tracking-widest text-cocoa gold-border">
                      <span aria-hidden>{surpriseTypeIcon(content.surpriseType)}</span>
                      {surpriseTypeLabel(content.surpriseType)}
                    </span>
                    <h2 className="gold-text mt-3 text-2xl font-semibold">{content.title}</h2>
                  </div>
                  {content.surpriseDescription && (
                    <p className="letter-text mt-4 text-[1.02rem] leading-relaxed text-cocoa">{content.surpriseDescription}</p>
                  )}
                  {content.externalUrl && (
                    <a
                      href={content.externalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-primary mt-5 inline-flex w-full items-center justify-center rounded-full py-3 text-sm"
                    >
                      Découvrir ↗
                    </a>
                  )}
                </motion.div>

                {content.media.length > 0 && (
                  <motion.div
                    initial={animate ? { opacity: 0, y: 16 } : false}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: d(2.2), duration: 0.7 }}
                    className="mt-6"
                  >
                    <MediaView media={content.media} />
                  </motion.div>
                )}

                {showPiece && result?.piece && (
                  <motion.div
                    initial={animate ? { opacity: 0, scale: 0.8 } : false}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: d(content.media.length ? 3 : 2.3), duration: 0.6, type: "spring" }}
                    className="mt-7 flex items-center gap-4 rounded-2xl bg-cream/80 p-4 gold-border"
                  >
                    <PieceThumb mediaId={result.piece.mediaId} />
                    <div className="text-sm">
                      <p className="font-display text-base italic text-cocoa-dark">
                        {result.newlyOpened ? "Une nouvelle pièce du puzzle !" : "Ta pièce du puzzle"}
                      </p>
                      <a href="/puzzle" className="mt-1 inline-block underline decoration-gold underline-offset-4">
                        Voir le puzzle
                      </a>
                    </div>
                  </motion.div>
                )}

                {mode === "julie" && result && (
                  <motion.div
                    initial={animate ? { opacity: 0 } : false}
                    animate={{ opacity: 1 }}
                    transition={{ delay: d(content.media.length ? 3.6 : 2.9), duration: 0.6 }}
                    className="mt-6"
                  >
                    <div className="mb-1.5 flex justify-between text-xs text-cocoa/80">
                      <span>Ta progression</span>
                      <span>
                        {result.openedCount} / {result.total}
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-cream gold-border">
                      <motion.div
                        className="h-full rounded-full bg-gradient-to-r from-gold to-champagne"
                        initial={{ width: `${((result.openedCount - (result.newlyOpened ? 1 : 0)) / result.total) * 100}%` }}
                        animate={{ width: `${(result.openedCount / result.total) * 100}%` }}
                        transition={{ delay: d(content.media.length ? 3.9 : 3.2), duration: 1 }}
                      />
                    </div>
                  </motion.div>
                )}
              </motion.article>
            )}
          </AnimatePresence>
        </div>
      </div>
    </motion.div>
  );
}

function PieceThumb({ mediaId }: { mediaId: string | null }) {
  if (!mediaId) {
    return (
      <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-champagne to-gold text-2xl text-ivory shadow-md">
        ♥
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`/api/media/${mediaId}`} alt="Nouvelle pièce du puzzle" className="h-16 w-16 shrink-0 rounded-lg object-cover shadow-md" />
  );
}

/** Enveloppe scellée : un toucher pour l'ouvrir. */
function Envelope({ day, christmas, opening, onOpen, ready }: { day: number; christmas: boolean; opening: boolean; onOpen: () => void; ready: boolean }) {
  return (
    <div className="flex flex-col items-center pt-10">
      <button
        type="button"
        onClick={onOpen}
        disabled={!ready || opening}
        aria-label={`Ouvrir l'enveloppe du jour ${day}`}
        className="relative w-full max-w-[340px] [perspective:1200px]"
      >
        <div
          className={`relative aspect-[1.45] w-full rounded-2xl shadow-[0_30px_60px_-20px_rgba(40,25,10,0.6)] ${
            christmas ? "bg-gradient-to-br from-[#c9a774] via-[#e2c999] to-[#a88452]" : "bg-gradient-to-br from-[#efe2cc] via-[#f7efe3] to-[#e3cfae]"
          }`}
        >
          {/* Lettre qui sort de l'enveloppe */}
          <motion.div
            className="paper absolute inset-x-5 top-3 bottom-3 rounded-xl"
            initial={{ y: 0 }}
            animate={opening ? { y: -120, transition: { delay: 0.6, duration: 0.9, ease: "easeOut" } } : { y: 0 }}
          >
            <div className="flex h-full items-start justify-center pt-5">
              <span className="font-display text-lg italic text-cocoa/80">Pour toi…</span>
            </div>
          </motion.div>
          {/* Poche avant */}
          <div
            className="absolute inset-0 rounded-2xl"
            style={{
              background: christmas
                ? "linear-gradient(160deg, #d9bd8a, #b8955f)"
                : "linear-gradient(160deg, #f3e6d1, #e6d3b3)",
              clipPath: "polygon(0 35%, 50% 72%, 100% 35%, 100% 100%, 0 100%)",
            }}
          />
          {/* Rabat */}
          <motion.div
            className="absolute inset-x-0 top-0 h-[62%] origin-top"
            style={{
              background: christmas ? "linear-gradient(180deg, #e7cf9f, #c19d66)" : "linear-gradient(180deg, #f9f1e4, #e9d8bb)",
              clipPath: "polygon(0 0, 100% 0, 50% 100%)",
              borderTopLeftRadius: 16,
              borderTopRightRadius: 16,
              zIndex: opening ? 0 : 2,
            }}
            initial={{ rotateX: 0 }}
            animate={opening ? { rotateX: 180, transition: { duration: 0.7, ease: "easeInOut" } } : { rotateX: 0 }}
          />
          {/* Sceau de cire */}
          <motion.div
            className="absolute left-1/2 top-[50%] z-10 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-ivory shadow-lg"
            style={{ background: "radial-gradient(circle at 35% 30%, #c98a7d, #8c4a3e 70%)" }}
            animate={opening ? { scale: 0, opacity: 0, transition: { duration: 0.35 } } : { scale: [1, 1.06, 1], transition: { repeat: Infinity, duration: 2.2 } }}
          >
            <span className="font-display text-xl font-semibold">{christmas ? "★" : day}</span>
          </motion.div>
        </div>
      </button>
      <p className="mt-8 text-center font-display text-lg italic text-ivory" aria-live="polite">
        {!ready ? "Un instant…" : opening ? "" : christmas ? "Le grand jour est arrivé. Touche le sceau ✨" : "Touche le sceau pour ouvrir ton enveloppe"}
      </p>
    </div>
  );
}
