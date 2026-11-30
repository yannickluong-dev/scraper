import { requireSession } from "@/lib/auth";
import { getPuzzleForUser } from "@/lib/calendar";
import { query, transaction } from "@/lib/db";
import { assertSameOrigin, handler, HttpError, json } from "@/lib/http";
import { deleteMedia, storeSmallFile } from "@/lib/media";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Vue complète du puzzle pour l'administrateur. */
export const GET = handler(async () => {
  await requireSession("admin");
  const puzzle = await getPuzzleForUser(null);
  const s = await getSettings();
  return json({ ...puzzle, fullImageMediaId: s.puzzleImageMediaId, finalMessage: s.finalMessage });
});

/**
 * Remplace l'image du puzzle. Le navigateur de l'administrateur découpe l'image
 * en 24 pièces (grille 4 × 6) et envoie : `full` + `piece_0` … `piece_23` (JPEG).
 * Chaque pièce est un média distinct : Julie ne reçoit que celles qu'elle a débloquées.
 */
export const POST = handler(async (req) => {
  assertSameOrigin(req);
  await requireSession("admin");
  const form = await req.formData();
  const files: { key: string; file: File }[] = [];
  for (const key of ["full", ...Array.from({ length: 24 }, (_, i) => `piece_${i}`)]) {
    const f = form.get(key);
    if (!(f instanceof File)) throw new HttpError(400, `Fichier manquant : ${key}`);
    files.push({ key, file: f });
  }
  const stored: Record<string, string> = {};
  for (const { key, file } of files) {
    const mime = file.type || "image/jpeg";
    if (!/^image\/(jpeg|webp|png)$/.test(mime)) throw new HttpError(415, "Format d'image invalide.");
    const m = await storeSmallFile(key === "full" ? "puzzle_full" : "puzzle_piece", mime, Buffer.from(await file.arrayBuffer()));
    stored[key] = m.id;
  }

  const old = await query<{ id: string }>("select id from media where kind in ('puzzle_piece', 'puzzle_full') and not (id = any($1))", [
    Object.values(stored),
  ]);
  await transaction(async (c) => {
    await c.query("update settings set puzzle_image_media_id = $1, updated_at = now() where id = 1", [stored.full]);
    for (let i = 0; i < 24; i++) {
      await c.query(
        "insert into puzzle_pieces (position, media_id) values ($1, $2) on conflict (position) do update set media_id = excluded.media_id",
        [i, stored[`piece_${i}`]],
      );
    }
  });
  for (const o of old) await deleteMedia(o.id).catch((e) => console.error(e));
  return json({ ok: true });
});

/** Supprime l'image du puzzle. */
export const DELETE = handler(async (req) => {
  assertSameOrigin(req);
  await requireSession("admin");
  const old = await query<{ id: string }>("select id from media where kind in ('puzzle_piece', 'puzzle_full')");
  for (const o of old) await deleteMedia(o.id).catch((e) => console.error(e));
  return json({ ok: true });
});
