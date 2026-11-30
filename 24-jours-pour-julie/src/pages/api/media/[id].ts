import type { NextApiRequest, NextApiResponse } from "next";
import { sessionFromCookies } from "@/lib/auth";
import { canAccess, getMedia, mediaResponse } from "@/lib/media";

/**
 * GET /api/media/:id — lecture sécurisée d'un média.
 *
 * Route « pages/api » (Node) plutôt qu'un Route Handler : elle permet de renvoyer un
 * en-tête Content-Length exact sur les réponses partielles (206), dont Safari iOS
 * a besoin pour lire les vidéos de manière fiable.
 */
export const config = { api: { responseLimit: false } };

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.setHeader("Allow", "GET, HEAD");
    return res.status(405).json({ error: "Méthode non autorisée." });
  }
  try {
    const session = await sessionFromCookies(req.cookies);
    if (!session) return res.status(401).json({ error: "Authentification requise." });
    const id = String(req.query.id ?? "");
    const m = await getMedia(id);
    // Même réponse pour « inexistant » et « pas encore disponible » : rien ne fuit.
    if (!m || !(await canAccess(session, m))) return res.status(404).json({ error: "Média introuvable." });

    const response = await mediaResponse(m, typeof req.headers.range === "string" ? req.headers.range : null);
    res.status(response.status);
    response.headers.forEach((value, key) => res.setHeader(key, value));
    if (req.method === "HEAD" || !response.body) return res.end();
    const reader = response.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!res.write(value)) await new Promise((r) => res.once("drain", r));
    }
    res.end();
  } catch (err) {
    console.error(err);
    if (!res.headersSent) res.status(500).json({ error: "Erreur de lecture du média." });
    else res.end();
  }
}
