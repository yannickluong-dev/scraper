"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";

export type MediaItem = { id: string; kind: string; mimeType: string; url: string };

/** Affiche photos, vidéos et sons servis par /api/media/:id (contrôle d'accès côté serveur). */
export default function MediaView({ media }: { media: MediaItem[] }) {
  const [zoom, setZoom] = useState<string | null>(null);
  if (!media.length) return null;
  return (
    <div className="space-y-4">
      {media.map((m) => {
        if (m.kind === "photo") {
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setZoom(m.url)}
              className="block w-full overflow-hidden rounded-2xl gold-border bg-cream"
              aria-label="Agrandir la photo"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={m.url} alt="" loading="lazy" className="h-auto w-full object-cover" />
            </button>
          );
        }
        if (m.kind === "video") {
          return (
            <video
              key={m.id}
              src={m.url}
              controls
              playsInline
              preload="metadata"
              className="w-full rounded-2xl gold-border bg-black"
            />
          );
        }
        if (m.kind === "audio") {
          return <audio key={m.id} src={m.url} controls preload="metadata" className="w-full" />;
        }
        return null;
      })}
      <AnimatePresence>
        {zoom && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[80] flex items-center justify-center bg-black/85 p-4"
            onClick={() => setZoom(null)}
            role="dialog"
            aria-label="Photo en grand"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={zoom} alt="" className="max-h-full max-w-full rounded-xl object-contain" />
            <button
              type="button"
              className="absolute right-4 top-[max(1rem,env(safe-area-inset-top))] rounded-full bg-white/15 px-4 py-2 text-sm text-white"
              onClick={() => setZoom(null)}
            >
              Fermer
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
