import { login } from "@/lib/auth";
import { assertSameOrigin, clientIp, handler, HttpError, json, readJson } from "@/lib/http";
import { getPublicSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

/** Connexion de Julie par code PIN à 4 chiffres. */
export const POST = handler(async (req) => {
  assertSameOrigin(req);
  const { pin } = await readJson<{ pin?: unknown }>(req);
  if (typeof pin !== "string" || !/^\d{4}$/.test(pin)) throw new HttpError(400, "Le code contient 4 chiffres.");
  const ok = await login("recipient", pin, clientIp(req));
  if (!ok) {
    const s = await getPublicSettings();
    return json({ error: s.pinErrorMessage }, { status: 401 });
  }
  return json({ ok: true });
});
