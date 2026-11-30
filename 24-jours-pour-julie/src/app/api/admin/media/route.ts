import { requireSession } from "@/lib/auth";
import { queryOne } from "@/lib/db";
import { assertSameOrigin, handler, HttpError, json, readJson } from "@/lib/http";
import { createMedia, getMedia, type MediaKind } from "@/lib/media";
import { activeDriver } from "@/lib/storage";

export const dynamic = "force-dynamic";

/**
 * Démarre l'ajout d'un média. Le fichier est ensuite envoyé par morceaux
 * (PUT /api/admin/media/:id/chunks/:idx) puis finalisé (POST /api/admin/media/:id/complete).
 */
export const POST = handler(async (req) => {
  assertSameOrigin(req);
  await requireSession("admin");
  const body = await readJson<{ kind?: string; mimeType?: string; fileSize?: number; day?: number; originalName?: string }>(req);
  const kind = body.kind as MediaKind;
  if (!["photo", "video", "audio", "music"].includes(kind)) throw new HttpError(400, "Type de média invalide.");
  let calendarDayId: number | null = null;
  if (kind !== "music") {
    const d = await queryOne<{ id: number }>("select id from calendar_days where day_number = $1", [Number(body.day)]);
    if (!d) throw new HttpError(400, "Jour invalide.");
    calendarDayId = d.id;
  }
  const m = await createMedia({
    kind,
    mimeType: String(body.mimeType || ""),
    fileSize: Number(body.fileSize),
    calendarDayId,
    originalName: body.originalName ?? null,
  });
  return json({ id: m.id, chunkSize: m.chunk_size, chunkCount: m.chunk_count, driver: m.storage_driver });
});

export const GET = handler(async (req) => {
  await requireSession("admin");
  const id = req.nextUrl.searchParams.get("id");
  if (id) {
    const m = await getMedia(id);
    if (!m) throw new HttpError(404, "Média introuvable.");
    return json({ id: m.id, kind: m.kind, status: m.status, mimeType: m.mime_type, fileSize: m.file_size });
  }
  return json({ driver: activeDriver() });
});
