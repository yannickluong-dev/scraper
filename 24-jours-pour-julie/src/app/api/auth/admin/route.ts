import { login } from "@/lib/auth";
import { assertSameOrigin, clientIp, handler, HttpError, json, readJson } from "@/lib/http";

export const dynamic = "force-dynamic";

/** Connexion administrateur. */
export const POST = handler(async (req) => {
  assertSameOrigin(req);
  const { password } = await readJson<{ password?: unknown }>(req);
  if (typeof password !== "string" || !password || password.length > 200) throw new HttpError(400, "Mot de passe requis.");
  const ok = await login("admin", password, clientIp(req));
  if (!ok) return json({ error: "Mot de passe incorrect." }, { status: 401 });
  return json({ ok: true });
});
