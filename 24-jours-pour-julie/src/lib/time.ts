/** Utilitaires de fuseau horaire — tout est calculé côté serveur. */

export const DEFAULT_TZ = "Europe/Paris";

/** Décalage (en minutes) du fuseau `tz` par rapport à UTC à l'instant `date`. */
function tzOffsetMinutes(date: Date, tz: string): number {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const parts = Object.fromEntries(dtf.formatToParts(date).map((p) => [p.type, p.value]));
  const asUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour),
    Number(parts.minute),
    Number(parts.second),
  );
  return Math.round((asUtc - date.getTime()) / 60000);
}

/** Convertit une date/heure "murale" (ex. 2026-12-01 00:00 à Paris) en instant UTC. */
export function zonedToUtc(dateStr: string, timeStr = "00:00", tz = DEFAULT_TZ): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  const [hh, mm] = timeStr.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, hh || 0, mm || 0);
  let offset = tzOffsetMinutes(new Date(guess), tz);
  let utc = guess - offset * 60000;
  // Deuxième passe pour les changements d'heure.
  const offset2 = tzOffsetMinutes(new Date(utc), tz);
  if (offset2 !== offset) {
    offset = offset2;
    utc = guess - offset * 60000;
  }
  return new Date(utc);
}

/** Retourne { date: "YYYY-MM-DD", time: "HH:mm" } dans le fuseau donné. */
export function utcToZonedParts(date: Date, tz = DEFAULT_TZ): { date: string; time: string } {
  const dtf = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
  const p = Object.fromEntries(dtf.formatToParts(date).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}

export function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return t.toISOString().slice(0, 10);
}

/**
 * Heure "officielle" du serveur. La seule source de vérité pour le déverrouillage :
 * l'heure du téléphone n'est jamais utilisée.
 * APP_NOW_OVERRIDE permet de simuler une date, mais jamais en production Vercel.
 */
export function serverNow(): Date {
  const override = process.env.APP_NOW_OVERRIDE;
  if (override && process.env.VERCEL_ENV !== "production") {
    const d = new Date(override);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return new Date();
}

export function formatDayFr(date: Date, tz = DEFAULT_TZ): string {
  return new Intl.DateTimeFormat("fr-FR", { timeZone: tz, day: "numeric", month: "long" }).format(date);
}

export function formatDateTimeFr(date: Date, tz = DEFAULT_TZ): string {
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: tz,
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}
