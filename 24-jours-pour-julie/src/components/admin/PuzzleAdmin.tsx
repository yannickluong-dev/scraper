"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AdminShell, { Card, Toast } from "./AdminShell";
import { slicePuzzle, uploadPuzzle } from "@/lib/upload-client";

type Piece = { position: number; mediaId: string | null; day: number | null };

export default function PuzzleAdmin({
  pieces,
  fullImageMediaId,
  finalMessage,
}: {
  pieces: Piece[];
  fullImageMediaId: string | null;
  finalMessage: string;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<{ full: Blob; pieces: Blob[]; preview: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [showFull, setShowFull] = useState(false);
  const [toast, setToast] = useState<{ m: string; t: "ok" | "error" } | null>(null);
  const flash = (m: string, t: "ok" | "error" = "ok") => {
    setToast({ m, t });
    window.setTimeout(() => setToast(null), 3500);
  };

  async function choose(files: FileList | null) {
    const f = files?.[0];
    if (!f) return;
    try {
      setPending(await slicePuzzle(f));
    } catch {
      flash("Impossible de lire cette image. Essayez un JPEG ou PNG.", "error");
    }
  }

  async function confirm() {
    if (!pending) return;
    setBusy(true);
    try {
      await uploadPuzzle(pending.full, pending.pieces);
      setPending(null);
      flash("Image du puzzle enregistrée ✓");
      router.refresh();
    } catch (e) {
      flash((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!window.confirm("Supprimer l'image du puzzle ?")) return;
    const r = await fetch("/api/admin/puzzle", { method: "DELETE" });
    flash(r.ok ? "Image supprimée." : "Échec de la suppression.", r.ok ? "ok" : "error");
    router.refresh();
  }

  return (
    <AdminShell title="Puzzle">
      <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
        <Card>
          <h2 className="text-lg italic">Grille 4 × 6</h2>
          <p className="mt-1 text-xs text-cocoa/75">
            Chaque pièce indique le jour qui la débloque. Pour changer l&apos;association, modifiez le champ « Pièce de puzzle » d&apos;un jour.
          </p>
          <div className="relative mx-auto mt-4 grid aspect-[2/3] w-full max-w-xs grid-cols-4 grid-rows-6 gap-[2px] rounded-xl bg-cream p-1 gold-border">
            {pieces.map((p) => (
              <div key={p.position} className="relative overflow-hidden rounded-[3px] bg-champagne-light">
                {p.mediaId && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={`/api/media/${p.mediaId}`} alt="" className="h-full w-full object-cover" />
                )}
                <span className="absolute bottom-0.5 right-0.5 rounded bg-cocoa/80 px-1 text-[0.6rem] text-ivory">
                  {p.day ? (
                    <Link href={`/admin/jour/${p.day}`}>J{p.day}</Link>
                  ) : (
                    "—"
                  )}
                </span>
              </div>
            ))}
            {showFull && fullImageMediaId && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`/api/media/${fullImageMediaId}`} alt="" className="absolute inset-0 h-full w-full rounded-xl object-cover" />
            )}
          </div>
          {fullImageMediaId && (
            <button type="button" onClick={() => setShowFull((v) => !v)} className="mt-3 text-sm underline">
              {showFull ? "Voir les pièces" : "Voir l'image complète"}
            </button>
          )}
        </Card>

        <Card>
          <h2 className="text-lg italic">Image finale</h2>
          <p className="mt-1 text-sm">
            Choisissez une photo de famille (de préférence verticale). Elle est recadrée au format 2:3 puis découpée en 24 pièces directement sur
            votre appareil. Julie ne reçoit que les pièces qu&apos;elle a débloquées ; l&apos;image complète n&apos;est accessible qu&apos;après la 24ᵉ
            case.
          </p>
          <p className="mt-3 text-sm">
            Message final : <em>« {finalMessage} »</em>{" "}
            <Link href="/admin/reglages" className="underline">
              modifier
            </Link>
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className="btn-primary rounded-full px-4 py-2 text-sm" onClick={() => input.current?.click()}>
              {fullImageMediaId ? "Remplacer l'image" : "Choisir une image"}
            </button>
            {fullImageMediaId && (
              <button type="button" className="rounded-full border border-rose-deep/60 px-4 py-2 text-sm text-rose-deep" onClick={remove}>
                Supprimer
              </button>
            )}
          </div>
          <input
            ref={input}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              void choose(e.target.files);
              e.target.value = "";
            }}
          />
          {pending && (
            <div className="mt-5">
              <p className="text-sm font-medium">Aperçu du recadrage :</p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={pending.preview} alt="Aperçu" className="mt-2 w-full max-w-[220px] rounded-xl gold-border" />
              <div className="mt-3 flex gap-2">
                <button type="button" disabled={busy} onClick={confirm} className="btn-primary rounded-full px-4 py-2 text-sm">
                  {busy ? "Envoi…" : "Valider et découper"}
                </button>
                <button type="button" onClick={() => setPending(null)} className="rounded-full bg-cream px-4 py-2 text-sm gold-border">
                  Annuler
                </button>
              </div>
            </div>
          )}
        </Card>
      </div>
      <Toast message={toast?.m ?? null} tone={toast?.t} />
    </AdminShell>
  );
}
