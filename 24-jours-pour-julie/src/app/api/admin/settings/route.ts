import { requireSession } from "@/lib/auth";
import { query } from "@/lib/db";
import { assertSameOrigin, handler, HttpError, json, readJson } from "@/lib/http";
import { getSettings, updateSettings } from "@/lib/settings";
import { activeDriver } from "@/lib/storage";
import { addDays, zonedToUtc } from "@/lib/time";

export const dynamic = "force-dynamic";

export const GET = handler(async () => {
  await requireSession("admin");
  return json({ settings: await getSettings(), storageDriver: activeDriver() });
});

const TEXT_LIMITS: Record<string, number> = {
  applicationTitle: 120,
  recipientName: 60,
  subtitle: 200,
  loginTitle: 120,
  welcomeMessage: 500,
  pinErrorMessage: 300,
  introductionLetter: 20000,
  finalMessage: 1000,
  signature: 80,
};

export const PUT = handler(async (req) => {
  assertSameOrigin(req);
  await requireSession("admin");
  const body = await readJson<Record<string, unknown>>(req);
  const patch: Record<string, unknown> = {};

  for (const [key, max] of Object.entries(TEXT_LIMITS)) {
    if (body[key] === undefined) continue;
    if (typeof body[key] !== "string" || (body[key] as string).length > max) throw new HttpError(400, `Champ invalide : ${key}`);
    patch[key] = body[key];
  }
  for (const key of ["snowEnabled", "animationsEnabled", "musicEnabled"]) {
    if (body[key] !== undefined) patch[key] = !!body[key];
  }
  if (body.timezone !== undefined) {
    try {
      new Intl.DateTimeFormat("fr-FR", { timeZone: String(body.timezone) });
    } catch {
      throw new HttpError(400, "Fuseau horaire invalide.");
    }
    patch.timezone = String(body.timezone);
  }
  if (body.startDate !== undefined) {
    if (typeof body.startDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(body.startDate)) throw new HttpError(400, "Date de début invalide.");
    patch.startDate = body.startDate;
  }
  if (body.chapters !== undefined) {
    const ch = body.chapters as { title?: unknown; subtitle?: unknown }[];
    if (!Array.isArray(ch) || ch.length !== 4) throw new HttpError(400, "Il faut exactement 4 chapitres.");
    patch.chapters = ch.map((c) => ({ title: String(c.title ?? "").slice(0, 120), subtitle: String(c.subtitle ?? "").slice(0, 200) }));
  }
  await updateSettings(patch);

  // Option : recalculer les 24 dates de déblocage (minuit, fuseau configuré) depuis la date de début.
  if (body.regenerateDates) {
    const s = await getSettings();
    for (let day = 1; day <= 24; day++) {
      await query("update calendar_days set unlock_at = $2, updated_at = now() where day_number = $1", [
        day,
        zonedToUtc(addDays(s.startDate, day - 1), "00:00", s.timezone),
      ]);
    }
  }
  return json({ settings: await getSettings() });
});
