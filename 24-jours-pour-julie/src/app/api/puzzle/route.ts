import { requireSession } from "@/lib/auth";
import { getPuzzleForUser } from "@/lib/calendar";
import { handler, json } from "@/lib/http";

export const dynamic = "force-dynamic";

/** Pièces découvertes — l'image complète n'est référencée qu'une fois les 24 cases ouvertes. */
export const GET = handler(async () => {
  const s = await requireSession("recipient");
  return json(await getPuzzleForUser(s.userId));
});
