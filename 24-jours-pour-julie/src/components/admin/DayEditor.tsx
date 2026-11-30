"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence } from "motion/react";
import AdminShell, { Card, Field, inputCls, Toast } from "./AdminShell";
import DayReveal from "../DayReveal";
import { SURPRISE_TYPES } from "@/lib/content";
import { utcToZonedParts, zonedToUtc } from "@/lib/time";
import { compressImage, deleteMedia, uploadMedia } from "@/lib/upload-client";

type Media = { id: string; kind: string; mimeType: string; url: string; fileSize: number; originalName: string | null };

export type EditorDay = {
  day: number;
  chapter: number;
  title: string;
  message: string;
  surpriseDescription: string;
  surpriseType: string;
  externalUrl: string | null;
  unlockAt: string;
  publicationStatus: "draft" | "published";
  piecePosition: number | null;
  openedAt: string | null;
};

type Upload = { key: string; name: string; progress: number; error?: string };

export default function DayEditor({
  initial,
  media: initialMedia,
  chapters,
  timezone,
}: {
  initial: EditorDay;
  media: Media[];
  chapters: { title: string }[];
  timezone: string;
}) {
  const router = useRouter();
  const local = utcToZonedParts(new Date(initial.unlockAt), timezone);
  const [form, setForm] = useState({
    chapter: initial.chapter,
    title: initial.title,
    message: initial.message,
    surpriseDescription: initial.surpriseDescription,
    surpriseType: initial.surpriseType,
    externalUrl: initial.externalUrl ?? "",
    unlockLocal: `${local.date}T${local.time}`,
    publicationStatus: initial.publicationStatus,
    piecePosition: initial.piecePosition ?? initial.day - 1,
  });
  const [media, setMedia] = useState<Media[]>(initialMedia);
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [toast, setToast] = useState<{ m: string; t: "ok" | "error" } | null>(null);
  const [preview, setPreview] = useState(false);
  const photoInput = useRef<HTMLInputElement>(null);
  const videoInput = useRef<HTMLInputElement>(null);
  const audioInput = useRef<HTMLInputElement>(null);

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setDirty(true);
  };
  const flash = (m: string, t: "ok" | "error" = "ok") => {
    setToast({ m, t });
    window.setTimeout(() => setToast(null), 3000);
  };

  async function save(): Promise<boolean> {
    setSaving(true);
    try {
      const [date, time] = form.unlockLocal.split("T");
      const r = await fetch(`/api/admin/calendar/${initial.day}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chapter: form.chapter,
          title: form.title,
          message: form.message,
          surpriseDescription: form.surpriseDescription,
          surpriseType: form.surpriseType,
          externalUrl: form.externalUrl,
          unlockAt: zonedToUtc(date, time, timezone).toISOString(),
          publicationStatus: form.publicationStatus,
          piecePosition: form.piecePosition,
        }),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(data.error || "Enregistrement impossible.");
      setDirty(false);
      flash("Enregistré ✓ — visible immédiatement chez Julie.");
      router.refresh();
      return true;
    } catch (e) {
      flash((e as Error).message, "error");
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function addFiles(files: FileList | null, kind: "photo" | "video" | "audio", replaceId?: string) {
    if (!files?.length) return;
    for (const original of Array.from(files)) {
      const key = `${Date.now()}-${Math.random()}`;
      setUploads((u) => [...u, { key, name: original.name, progress: 0 }]);
      const update = (patch: Partial<Upload>) => setUploads((u) => u.map((x) => (x.key === key ? { ...x, ...patch } : x)));
      try {
        const file = kind === "photo" ? await compressImage(original) : original;
        const res = await uploadMedia(file, { kind, day: initial.day }, (p) => update({ progress: p }));
        setMedia((m) => [...m, { ...res, fileSize: file.size, originalName: file.name }]);
        if (replaceId) {
          await deleteMedia(replaceId);
          setMedia((m) => m.filter((x) => x.id !== replaceId));
        }
        setUploads((u) => u.filter((x) => x.key !== key));
      } catch (e) {
        update({ error: (e as Error).message });
      }
    }
    router.refresh();
  }

  async function remove(id: string) {
    if (!window.confirm("Supprimer ce média ?")) return;
    try {
      await deleteMedia(id);
      setMedia((m) => m.filter((x) => x.id !== id));
      flash("Média supprimé.");
    } catch (e) {
      flash((e as Error).message, "error");
    }
  }

  async function openPreview() {
    if (dirty && !(await save())) return;
    setPreview(true);
  }

  const nav = (
    <div className="flex gap-2 text-sm">
      {initial.day > 1 && (
        <Link className="rounded-full bg-ivory px-3 py-1.5 gold-border" href={`/admin/jour/${initial.day - 1}`}>
          ← Jour {initial.day - 1}
        </Link>
      )}
      {initial.day < 24 && (
        <Link className="rounded-full bg-ivory px-3 py-1.5 gold-border" href={`/admin/jour/${initial.day + 1}`}>
          Jour {initial.day + 1} →
        </Link>
      )}
    </div>
  );

  return (
    <AdminShell title={`Jour ${initial.day}`} actions={nav}>
      {initial.openedAt && (
        <p className="mb-4 rounded-xl bg-champagne/25 px-4 py-2 text-sm">
          ♥ Julie a ouvert cette enveloppe le{" "}
          {new Intl.DateTimeFormat("fr-FR", { timeZone: timezone, dateStyle: "long", timeStyle: "short" }).format(new Date(initial.openedAt))}.
        </p>
      )}
      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Card>
          <div className="grid gap-4">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Chapitre">
                <select className={inputCls} value={form.chapter} onChange={(e) => set("chapter", Number(e.target.value))}>
                  {chapters.map((c, i) => (
                    <option key={i} value={i + 1}>
                      {i + 1}. {c.title}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Type de surprise">
                <select className={inputCls} value={form.surpriseType} onChange={(e) => set("surpriseType", e.target.value)}>
                  {SURPRISE_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.icon} {t.label}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="Message personnel" hint="La phrase révélée à l'ouverture de l'enveloppe.">
              <textarea className={`${inputCls} min-h-[80px]`} value={form.message} onChange={(e) => set("message", e.target.value)} maxLength={2000} />
            </Field>
            <Field label="Titre de la surprise">
              <input className={inputCls} value={form.title} onChange={(e) => set("title", e.target.value)} maxLength={200} />
            </Field>
            <Field label="Description de la surprise" hint="Lettre, souvenir, énigme, conditions du bon… Les retours à la ligne sont conservés.">
              <textarea
                className={`${inputCls} min-h-[180px]`}
                value={form.surpriseDescription}
                onChange={(e) => set("surpriseDescription", e.target.value)}
                maxLength={20000}
              />
            </Field>
            <Field label="Lien externe (facultatif)" hint="Doit commencer par https://">
              <input
                className={inputCls}
                type="url"
                inputMode="url"
                placeholder="https://"
                value={form.externalUrl}
                onChange={(e) => set("externalUrl", e.target.value)}
              />
            </Field>
          </div>
        </Card>

        <div className="grid content-start gap-4">
          <Card>
            <div className="grid gap-4">
              <Field label={`Date de disponibilité (heure de ${timezone})`}>
                <input
                  className={inputCls}
                  type="datetime-local"
                  value={form.unlockLocal}
                  onChange={(e) => set("unlockLocal", e.target.value)}
                  required
                />
              </Field>
              <Field label="Statut">
                <select
                  className={inputCls}
                  value={form.publicationStatus}
                  onChange={(e) => set("publicationStatus", e.target.value as "draft" | "published")}
                >
                  <option value="published">Publié</option>
                  <option value="draft">Brouillon (reste verrouillé pour Julie)</option>
                </select>
              </Field>
              <Field label="Pièce de puzzle associée" hint="Si la pièce est déjà associée à un autre jour, les deux jours échangent leurs pièces.">
                <select className={inputCls} value={form.piecePosition} onChange={(e) => set("piecePosition", Number(e.target.value))}>
                  {Array.from({ length: 24 }, (_, p) => (
                    <option key={p} value={p}>
                      Pièce {p + 1} — ligne {Math.floor(p / 4) + 1}, colonne {(p % 4) + 1}
                    </option>
                  ))}
                </select>
              </Field>
              <div className="flex gap-2">
                <button type="button" onClick={save} disabled={saving} className="btn-primary flex-1 rounded-full py-3">
                  {saving ? "Enregistrement…" : dirty ? "Enregistrer" : "Enregistré"}
                </button>
                <button type="button" onClick={openPreview} className="flex-1 rounded-full bg-cream py-3 gold-border">
                  Aperçu
                </button>
              </div>
              <p className="text-xs text-cocoa/70">L&apos;aperçu ne compte pas comme une ouverture pour Julie.</p>
            </div>
          </Card>

          <Card>
            <h2 className="text-lg italic">Photos, vidéos et sons</h2>
            <p className="mt-1 text-xs text-cocoa/75">
              Les photos sont compressées automatiquement. Vidéos : MP4 ou MOV (iPhone) jusqu&apos;à 500 Mo. Stockage privé.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className="rounded-full bg-cream px-3 py-2 text-sm gold-border" onClick={() => photoInput.current?.click()}>
                + Photos
              </button>
              <button type="button" className="rounded-full bg-cream px-3 py-2 text-sm gold-border" onClick={() => videoInput.current?.click()}>
                + Vidéo
              </button>
              <button type="button" className="rounded-full bg-cream px-3 py-2 text-sm gold-border" onClick={() => audioInput.current?.click()}>
                + Son
              </button>
            </div>
            <input
              ref={photoInput}
              type="file"
              accept="image/*"
              multiple
              hidden
              onChange={(e) => {
                void addFiles(e.target.files, "photo");
                e.target.value = "";
              }}
            />
            <input
              ref={videoInput}
              type="file"
              accept="video/mp4,video/quicktime,video/webm,video/*"
              hidden
              onChange={(e) => {
                void addFiles(e.target.files, "video");
                e.target.value = "";
              }}
            />
            <input
              ref={audioInput}
              type="file"
              accept="audio/*"
              hidden
              onChange={(e) => {
                void addFiles(e.target.files, "audio");
                e.target.value = "";
              }}
            />

            {uploads.length > 0 && (
              <ul className="mt-3 space-y-2 text-xs">
                {uploads.map((u) => (
                  <li key={u.key}>
                    <div className="flex justify-between">
                      <span className="truncate">{u.name}</span>
                      <span>{u.error ? "Erreur" : `${Math.round(u.progress * 100)} %`}</span>
                    </div>
                    {u.error ? (
                      <p className="text-rose-deep">{u.error}</p>
                    ) : (
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-cream">
                        <div className="h-full bg-gold transition-all" style={{ width: `${u.progress * 100}%` }} />
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}

            <ul className="mt-4 grid grid-cols-2 gap-3">
              {media.map((m) => (
                <li key={m.id} className="overflow-hidden rounded-xl bg-cream gold-border">
                  {m.kind === "photo" ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={m.url} alt="" className="aspect-square w-full object-cover" loading="lazy" />
                  ) : m.kind === "video" ? (
                    <video src={m.url} className="aspect-square w-full bg-black object-cover" controls playsInline preload="metadata" />
                  ) : (
                    <div className="flex aspect-square items-center justify-center p-2">
                      <audio src={m.url} controls className="w-full" preload="none" />
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-1 px-2 py-1.5 text-[0.7rem]">
                    <span className="truncate" title={m.originalName ?? ""}>
                      {m.fileSize < 1024 * 1024 ? `${Math.max(1, Math.round(m.fileSize / 1024))} Ko` : `${(m.fileSize / 1024 / 1024).toFixed(1)} Mo`}
                    </span>
                    <span className="flex gap-2">
                      <label className="cursor-pointer underline">
                        Remplacer
                        <input
                          type="file"
                          hidden
                          accept={m.kind === "photo" ? "image/*" : m.kind === "video" ? "video/*" : "audio/*"}
                          onChange={(e) => {
                            void addFiles(e.target.files, m.kind as "photo" | "video" | "audio", m.id);
                            e.target.value = "";
                          }}
                        />
                      </label>
                      <button type="button" className="text-rose-deep underline" onClick={() => remove(m.id)}>
                        Suppr.
                      </button>
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>

      <Toast message={toast?.m ?? null} tone={toast?.t} />
      <AnimatePresence>
        {preview && <DayReveal key="preview" day={initial.day} mode="preview" onClose={() => setPreview(false)} />}
      </AnimatePresence>
    </AdminShell>
  );
}
