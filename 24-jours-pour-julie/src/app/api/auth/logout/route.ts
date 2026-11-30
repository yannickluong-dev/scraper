import { logout } from "@/lib/auth";
import { assertSameOrigin, handler, json } from "@/lib/http";

export const dynamic = "force-dynamic";

/** Déconnexion. ?role=admin pour l'espace administrateur. */
export const POST = handler(async (req) => {
  assertSameOrigin(req);
  const role = req.nextUrl.searchParams.get("role") === "admin" ? "admin" : "recipient";
  await logout(role);
  return json({ ok: true });
});
