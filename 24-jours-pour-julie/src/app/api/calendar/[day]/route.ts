import { requireSession } from "@/lib/auth";
import { getDayContentForUser } from "@/lib/calendar";
import { handler, json, parseDayParam } from "@/lib/http";

export const dynamic = "force-dynamic";

/** Contenu d'une case — uniquement si sa date de disponibilité (serveur) est atteinte. */
export const GET = handler<{ params: Promise<{ day: string }> }>(async (_req, { params }) => {
  const s = await requireSession("recipient");
  const day = parseDayParam((await params).day);
  return json(await getDayContentForUser(s.userId, day));
});
