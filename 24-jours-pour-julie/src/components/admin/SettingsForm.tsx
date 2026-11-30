"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import AdminShell, { Card, Field, inputCls, Toast } from "./AdminShell";
import { uploadMedia, deleteMedia } from "@/lib/upload-client";

export type SettingsData = {
  applicationTitle: string;
  recipientName: string;
  subtitle: string;
  loginTitle: string;
  welcomeMessage: string;
  pinErrorMessage: string;
  introductionLetter: string;
  signature: string;
  startDate: string;
  timezone: string;
  snowEnabled: boolean;
  animationsEnabled: boolean;
  musicEnabled: boolean;
  musicMediaId: string | null;
  finalMessage: string;
  chapters: { title: string; subtitle: string }[];
};

export default function SettingsForm({ initial, storageDriver }: { initial: SettingsData; storageDriver: string }) {
  const router = useRouter();
  const [s, setS] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ m: string; t: "ok" | "error" } | null>(null);
  const [musicProgress, setMusicProgress] = useState<number | null>(null);
  const [cred, setCred] = useState({ currentPassword: "", newPin: "", newAdminPassword: "" });
  const musicInput = useRef<HTMLInputElement>(null);

  const flash = (m: string, t: "ok" | "error" = "ok") => {
    setToast({ m, t });
    window.setTimeout(() => setToast(null), 3500);
  };
  const set = <K extends keyof SettingsData>(k: K, v: SettingsData[K]) => setS((x) => ({ ...x, [k]: v }));

  async function put(body: Record<string, unknown>, okMsg: string) {
    setSaving(true);
    try {
      const r = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(data.error || "Enregistrement impossible.");
      setS((x) => ({ ...x, ...data.settings }));
      flash(okMsg);
      router.refresh();
    } catch (e) {
      flash((e as Error).message, "error");
    } finally {
      setSaving(false);
    }
  }

  function saveAll(e: React.FormEvent) {
    e.preventDefault();
    const { musicMediaId: _ignored, ...rest } = s;
    void _ignored;
    void put(rest, "Réglages enregistrés ✓");
  }

  async function regenerate() {
    if (!window.confirm(`Recalculer les 24 dates à partir du ${s.startDate} (minuit, ${s.timezone}) ? Les dates personnalisées seront remplacées.`)) return;
    await put({ startDate: s.startDate, timezone: s.timezone, regenerateDates: true }, "Les 24 dates ont été recalculées ✓");
  }

  async function uploadMusic(files: FileList | null) {
    const f = files?.[0];
    if (!f) return;
    try {
      setMusicProgress(0);
      const res = await uploadMedia(f, { kind: "music" }, setMusicProgress);
      set("musicMediaId", res.id);
      flash("Musique ajoutée ✓");
    } catch (e) {
      flash((e as Error).message, "error");
    } finally {
      setMusicProgress(null);
    }
  }

  async function removeMusic() {
    if (!s.musicMediaId || !window.confirm("Supprimer la musique d'ambiance ?")) return;
    await deleteMedia(s.musicMediaId);
    set("musicMediaId", null);
    flash("Musique supprimée.");
  }

  async function saveCredentials(e: React.FormEvent) {
    e.preventDefault();
    try {
      const r = await fetch("/api/admin/credentials", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cred),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(data.error || "Modification impossible.");
      setCred({ currentPassword: "", newPin: "", newAdminPassword: "" });
      if (data.relogin) {
        window.location.replace("/admin/connexion");
        return;
      }
      flash("Identifiants mis à jour ✓");
    } catch (e) {
      flash((e as Error).message, "error");
    }
  }

  async function resetProgress() {
    const answer = window.prompt('Cette action efface la progression de Julie (cases ouvertes, puzzle, bons utilisés). Tapez REINITIALISER pour confirmer.');
    if (answer !== "REINITIALISER") return;
    const r = await fetch("/api/admin/progress", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ confirm: "REINITIALISER" }),
    });
    flash(r.ok ? "Progression réinitialisée." : "Échec de la réinitialisation.", r.ok ? "ok" : "error");
  }

  const text = (k: keyof SettingsData, label: string, hint?: string) => (
    <Field label={label} hint={hint}>
      <input className={inputCls} value={s[k] as string} onChange={(e) => set(k, e.target.value as never)} />
    </Field>
  );

  return (
    <AdminShell title="Réglages">
      <form onSubmit={saveAll} className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-4 text-lg italic">Textes</h2>
          <div className="grid gap-4">
            {text("applicationTitle", "Titre de l'application")}
            {text("subtitle", "Sous-titre")}
            {text("recipientName", "Prénom de la destinataire")}
            {text("loginTitle", "Titre de l'écran de connexion")}
            {text("pinErrorMessage", "Message en cas de code incorrect")}
            {text("welcomeMessage", "Message d'accueil")}
            {text("signature", "Signature de la lettre")}
          </div>
        </Card>

        <Card>
          <h2 className="mb-4 text-lg italic">Lettre d&apos;introduction</h2>
          <textarea
            className={`${inputCls} min-h-[420px] leading-relaxed`}
            value={s.introductionLetter}
            onChange={(e) => set("introductionLetter", e.target.value)}
            aria-label="Lettre d'introduction"
          />
        </Card>

        <Card>
          <h2 className="mb-4 text-lg italic">Chapitres</h2>
          <div className="grid gap-3">
            {s.chapters.map((c, i) => (
              <div key={i} className="grid grid-cols-[auto_1fr] items-start gap-2">
                <span className="mt-2.5 font-display">{i + 1}.</span>
                <div className="grid gap-2">
                  <input
                    className={inputCls}
                    value={c.title}
                    aria-label={`Titre du chapitre ${i + 1}`}
                    onChange={(e) => set("chapters", s.chapters.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))}
                  />
                  <input
                    className={inputCls}
                    value={c.subtitle}
                    placeholder="Sous-titre"
                    aria-label={`Sous-titre du chapitre ${i + 1}`}
                    onChange={(e) => set("chapters", s.chapters.map((x, j) => (j === i ? { ...x, subtitle: e.target.value } : x)))}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <h2 className="mb-4 text-lg italic">Calendrier & animations</h2>
          <div className="grid gap-4">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Date de début">
                <input type="date" className={inputCls} value={s.startDate} onChange={(e) => set("startDate", e.target.value)} />
              </Field>
              <Field label="Fuseau horaire">
                <input className={inputCls} value={s.timezone} onChange={(e) => set("timezone", e.target.value)} />
              </Field>
            </div>
            <button type="button" onClick={regenerate} className="rounded-full bg-cream px-4 py-2 text-sm gold-border">
              Recalculer les 24 dates (une case par jour à minuit)
            </button>
            <Toggle label="Neige" checked={s.snowEnabled} onChange={(v) => set("snowEnabled", v)} />
            <Toggle label="Animations (scintillements, confettis, enveloppe)" checked={s.animationsEnabled} onChange={(v) => set("animationsEnabled", v)} />
            <Toggle label="Musique d'ambiance (facultative)" checked={s.musicEnabled} onChange={(v) => set("musicEnabled", v)} />
            <div className="rounded-xl bg-cream/70 p-3 text-sm">
              {s.musicMediaId ? (
                <div className="grid gap-2">
                  <audio src={`/api/media/${s.musicMediaId}`} controls preload="none" className="w-full" />
                  <button type="button" onClick={removeMusic} className="justify-self-start text-xs text-rose-deep underline">
                    Supprimer la musique
                  </button>
                </div>
              ) : (
                <p className="text-xs">Aucune musique. Ajoutez un MP3 ou M4A (max 40 Mo).</p>
              )}
              <button type="button" className="mt-2 rounded-full bg-ivory px-3 py-1.5 text-xs gold-border" onClick={() => musicInput.current?.click()}>
                {musicProgress !== null ? `Envoi… ${Math.round(musicProgress * 100)} %` : s.musicMediaId ? "Remplacer la musique" : "Ajouter une musique"}
              </button>
              <input ref={musicInput} type="file" accept="audio/*" hidden onChange={(e) => void uploadMusic(e.target.files)} />
            </div>
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <h2 className="mb-4 text-lg italic">Révélation finale</h2>
          <Field label="Message affiché avec la photo finale du puzzle">
            <input className={inputCls} value={s.finalMessage} onChange={(e) => set("finalMessage", e.target.value)} />
          </Field>
        </Card>

        <div className="sticky bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-20 lg:col-span-2">
          <button type="submit" disabled={saving} className="btn-primary w-full rounded-full py-3.5 shadow-xl">
            {saving ? "Enregistrement…" : "Enregistrer les réglages"}
          </button>
        </div>
      </form>

      <div className="mt-8 grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-1 text-lg italic">Sécurité</h2>
          <p className="mb-4 text-xs text-cocoa/75">
            Changer le code de Julie la déconnecte de ses appareils. Changer le mot de passe administrateur vous déconnecte.
          </p>
          <form onSubmit={saveCredentials} className="grid gap-3">
            <Field label="Mot de passe administrateur actuel">
              <input
                type="password"
                autoComplete="current-password"
                required
                className={inputCls}
                value={cred.currentPassword}
                onChange={(e) => setCred({ ...cred, currentPassword: e.target.value })}
              />
            </Field>
            <Field label="Nouveau code de Julie (4 chiffres)">
              <input
                inputMode="numeric"
                pattern="\d{4}"
                maxLength={4}
                autoComplete="off"
                className={inputCls}
                value={cred.newPin}
                onChange={(e) => setCred({ ...cred, newPin: e.target.value.replace(/\D/g, "") })}
              />
            </Field>
            <Field label="Nouveau mot de passe administrateur (12 caractères min.)">
              <input
                type="password"
                autoComplete="new-password"
                minLength={12}
                className={inputCls}
                value={cred.newAdminPassword}
                onChange={(e) => setCred({ ...cred, newAdminPassword: e.target.value })}
              />
            </Field>
            <button type="submit" className="btn-primary rounded-full py-2.5 text-sm">
              Mettre à jour
            </button>
          </form>
        </Card>

        <Card>
          <h2 className="mb-2 text-lg italic">Technique</h2>
          <p className="text-sm">
            Stockage des médias : <strong>{storageDriver === "blob" ? "Vercel Blob (privé)" : "PostgreSQL"}</strong>
          </p>
          <p className="mt-1 text-xs text-cocoa/75">
            Les médias ne sont jamais accessibles publiquement : ils transitent par /api/media avec vérification de la session et de la date.
          </p>
          <hr className="my-4 border-gold/30" />
          <h3 className="text-base italic text-rose-deep">Zone sensible</h3>
          <p className="mt-1 text-xs">Après vos tests, remettez la progression de Julie à zéro avant le 1er décembre.</p>
          <button type="button" onClick={resetProgress} className="mt-3 rounded-full border border-rose-deep/60 px-4 py-2 text-sm text-rose-deep">
            Réinitialiser la progression de Julie
          </button>
        </Card>
      </div>
      <Toast message={toast?.m ?? null} tone={toast?.t} />
    </AdminShell>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 text-sm">
      <span>{label}</span>
      <span className="relative inline-flex">
        <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span className="h-7 w-12 rounded-full bg-cocoa/20 transition peer-checked:bg-gold peer-focus-visible:ring-2 peer-focus-visible:ring-cocoa" />
        <span className="absolute left-1 top-1 h-5 w-5 rounded-full bg-white shadow transition peer-checked:translate-x-5" />
      </span>
    </label>
  );
}
