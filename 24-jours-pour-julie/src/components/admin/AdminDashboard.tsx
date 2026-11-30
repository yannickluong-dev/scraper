"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence } from "motion/react";
import AdminShell, { Card } from "./AdminShell";
import DayReveal from "../DayReveal";
import { surpriseTypeIcon, surpriseTypeLabel } from "@/lib/content";

export type AdminDay = {
  day: number;
  chapter: number;
  title: string;
  message: string;
  surpriseType: string;
  unlockAt: string;
  publicationStatus: "draft" | "published";
  available: boolean;
  openedAt: string | null;
  mediaCount: number;
  photoCount: number;
  videoCount: number;
  piecePosition: number | null;
  missing: string[];
};

const fmt = (iso: string, tz: string) =>
  new Intl.DateTimeFormat("fr-FR", { timeZone: tz, weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(
    new Date(iso),
  );

export default function AdminDashboard({
  days,
  serverNow,
  timezone,
  chapters,
  storageDriver,
  hasPuzzleImage,
  recipientConfigured,
}: {
  days: AdminDay[];
  serverNow: string;
  timezone: string;
  chapters: { title: string }[];
  storageDriver: string;
  hasPuzzleImage: boolean;
  recipientConfigured: boolean;
}) {
  const [preview, setPreview] = useState<number | null>(null);
  const [filter, setFilter] = useState<"all" | "missing" | "draft">("all");
  const now = new Date(serverNow).getTime();
  const opened = days.filter((d) => d.openedAt).length;
  const published = days.filter((d) => d.publicationStatus === "published").length;
  const incomplete = days.filter((d) => d.missing.length).length;
  const upcoming = days.filter((d) => new Date(d.unlockAt).getTime() > now).slice(0, 3);
  const shown = days.filter((d) => (filter === "missing" ? d.missing.length > 0 : filter === "draft" ? d.publicationStatus === "draft" : true));

  return (
    <AdminShell title="Tableau de bord">
      {!recipientConfigured && (
        <Card className="mb-4 border-rose-deep/60 bg-rose/10">
          <p className="text-sm">
            ⚠️ Le code de Julie n&apos;est pas encore défini. Définissez-le dans <Link className="underline" href="/admin/reglages">Réglages → Sécurité</Link>{" "}
            ou via la variable <code>JULIE_PIN</code>.
          </p>
        </Card>
      )}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Ouvertes par Julie" value={`${opened} / 24`} />
        <Stat label="Publiées" value={`${published} / 24`} />
        <Stat label="À compléter" value={String(incomplete)} warn={incomplete > 0} />
        <Stat label="Stockage médias" value={storageDriver === "blob" ? "Vercel Blob" : "PostgreSQL"} small />
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Card>
          <h2 className="text-lg italic">Prochaines surprises</h2>
          {upcoming.length === 0 ? (
            <p className="mt-2 text-sm">Toutes les surprises sont disponibles.</p>
          ) : (
            <ul className="mt-2 space-y-2 text-sm">
              {upcoming.map((d) => (
                <li key={d.day} className="flex items-center justify-between gap-2">
                  <span>
                    <strong>Jour {d.day}</strong> · {d.title || <em>sans titre</em>}
                  </span>
                  <span className="shrink-0 text-xs text-cocoa/80">{fmt(d.unlockAt, timezone)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <h2 className="text-lg italic">Progression du calendrier</h2>
          <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-cream gold-border">
            <div className="h-full bg-gradient-to-r from-gold to-champagne" style={{ width: `${(opened / 24) * 100}%` }} />
          </div>
          <p className="mt-2 text-sm">
            {days.filter((d) => d.available).length} case(s) disponible(s), {opened} ouverte(s).{" "}
            {!hasPuzzleImage && (
              <>
                <Link href="/admin/puzzle" className="underline">
                  Image du puzzle à ajouter
                </Link>
                .
              </>
            )}
          </p>
          <p className="mt-1 text-xs text-cocoa/70">Heure serveur : {fmt(serverNow, timezone)}</p>
        </Card>
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-2 text-sm">
        <span className="mr-1 font-medium">Afficher :</span>
        {(
          [
            ["all", "Tout"],
            ["missing", "À compléter"],
            ["draft", "Brouillons"],
          ] as const
        ).map(([v, l]) => (
          <button
            key={v}
            type="button"
            onClick={() => setFilter(v)}
            className={`rounded-full px-3 py-1 ${filter === v ? "bg-cocoa text-ivory" : "bg-ivory gold-border"}`}
          >
            {l}
          </button>
        ))}
      </div>

      <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((d) => {
          const status = d.openedAt ? "Ouverte par Julie" : d.available ? "Disponible" : "Verrouillée";
          return (
            <li key={d.day} className="flex flex-col rounded-2xl bg-ivory p-4 gold-border">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs uppercase tracking-wider text-cocoa/70">
                    Jour {d.day} · {chapters[d.chapter - 1]?.title}
                  </p>
                  <p className="mt-0.5 font-display text-lg italic text-cocoa-dark">
                    <span aria-hidden>{surpriseTypeIcon(d.surpriseType)} </span>
                    {d.title || <em className="text-cocoa/60">Sans titre</em>}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[0.65rem] uppercase tracking-wider ${
                    d.publicationStatus === "draft" ? "bg-cocoa/10 text-cocoa" : "bg-champagne/40 text-cocoa-dark"
                  }`}
                >
                  {d.publicationStatus === "draft" ? "Brouillon" : "Publié"}
                </span>
              </div>
              <p className="mt-2 line-clamp-2 text-sm italic text-cocoa/85">« {d.message} »</p>
              <div className="mt-3 flex flex-wrap gap-1.5 text-[0.7rem]">
                <Badge>{surpriseTypeLabel(d.surpriseType)}</Badge>
                <Badge>{status}</Badge>
                <Badge>{fmt(d.unlockAt, timezone)}</Badge>
                {d.mediaCount > 0 && <Badge>{d.mediaCount} média(s)</Badge>}
                {d.piecePosition !== null && <Badge>Pièce {d.piecePosition + 1}</Badge>}
              </div>
              {d.missing.length > 0 && <p className="mt-2 text-xs text-rose-deep">À compléter : {d.missing.join(", ")}</p>}
              <div className="mt-auto flex gap-2 pt-4">
                <Link href={`/admin/jour/${d.day}`} className="btn-primary flex-1 rounded-full py-2 text-center text-sm">
                  Modifier
                </Link>
                <button type="button" onClick={() => setPreview(d.day)} className="flex-1 rounded-full bg-cream py-2 text-sm gold-border">
                  Aperçu
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      <AnimatePresence>
        {preview !== null && <DayReveal key={preview} day={preview} mode="preview" chapterTitle="" onClose={() => setPreview(null)} />}
      </AnimatePresence>
    </AdminShell>
  );
}

function Stat({ label, value, warn, small }: { label: string; value: string; warn?: boolean; small?: boolean }) {
  return (
    <div className="rounded-2xl bg-ivory p-4 gold-border">
      <p className="text-xs text-cocoa/75">{label}</p>
      <p className={`mt-1 font-display ${small ? "text-lg" : "text-2xl"} ${warn ? "text-rose-deep" : "text-cocoa-dark"}`}>{value}</p>
    </div>
  );
}

function Badge({ children }: { children: React.ReactNode }) {
  return <span className="rounded-full bg-cream px-2 py-0.5 gold-border">{children}</span>;
}
