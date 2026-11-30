import { requireSession } from "@/lib/auth";
import { query } from "@/lib/db";
import { assertSameOrigin, handler, HttpError, json, readJson } from "@/lib/http";

export const dynamic = "force-dynamic";

/** Remise à zéro de la progression de Julie (utile après des tests). */
export const DELETE = handler(async (req) => {
  assertSameOrigin(req);
  await requireSession("admin");
  const { confirm } = await readJson<{ confirm?: string }>(req);
  if (confirm !== "REINITIALISER") throw new HttpError(400, "Confirmation requise.");
  await query("delete from user_progress where user_id in (select id from users where role = 'recipient')");
  return json({ ok: true });
});
