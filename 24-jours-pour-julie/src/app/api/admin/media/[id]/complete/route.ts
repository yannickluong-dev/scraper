import { requireSession } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import { assertSameOrigin, handler, json } from "@/lib/http";
import { completeMedia, deleteMedia } from "@/lib/media";

export const dynamic = "force-dynamic";

export const POST = handler<{ params: Promise<{ id: string }> }>(async (req, { params }) => {
  assertSameOrigin(req);
  await requireSession("admin");
  const m = await completeMedia((await params).id);
  if (m.kind === "music") {
    // Une seule musique d'ambiance : l'ancienne est remplacée.
    const prev = await queryOne<{ music_media_id: string | null }>("select music_media_id from settings where id = 1");
    await query("update settings set music_media_id = $1, updated_at = now() where id = 1", [m.id]);
    if (prev?.music_media_id && prev.music_media_id !== m.id) await deleteMedia(prev.music_media_id).catch(() => {});
  }
  return json({ id: m.id, kind: m.kind, mimeType: m.mime_type, url: `/api/media/${m.id}` });
});
