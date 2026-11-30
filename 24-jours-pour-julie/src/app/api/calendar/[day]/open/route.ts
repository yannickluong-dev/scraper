import { requireSession } from "@/lib/auth";
import { openDay } from "@/lib/calendar";
import { assertSameOrigin, handler, json, parseDayParam } from "@/lib/http";

export const dynamic = "force-dynamic";

/** Enregistre l'ouverture d'une case (comptée une seule fois) et révèle la pièce de puzzle. */
export const POST = handler<{ params: Promise<{ day: string }> }>(async (req, { params }) => {
  assertSameOrigin(req);
  const s = await requireSession("recipient");
  const day = parseDayParam((await params).day);
  return json(await openDay(s.userId, day));
});
