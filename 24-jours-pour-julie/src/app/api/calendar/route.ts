import { requireSession } from "@/lib/auth";
import { getCalendarForUser } from "@/lib/calendar";
import { handler, json } from "@/lib/http";

export const dynamic = "force-dynamic";

/** Liste des 24 cases et leur statut — sans aucun contenu des cases futures. */
export const GET = handler(async () => {
  const s = await requireSession("recipient");
  return json(await getCalendarForUser(s.userId));
});
