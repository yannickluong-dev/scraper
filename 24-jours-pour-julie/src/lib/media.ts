import { randomToken } from "./crypto";
import { query, queryOne, transaction } from "./db";
import { HttpError } from "./http";
import { isAvailable } from "./calendar";
import { activeDriver, CHUNK_SIZE, countChunks, getChunk, putChunk, removeChunks, type Driver } from "./storage";
import type { Session } from "./auth";
import { serverNow } from "./time";

export type MediaKind = "photo" | "video" | "audio" | "puzzle_piece" | "puzzle_full" | "music";

export type MediaRow = {
  id: string;
  calendar_day_id: number | null;
  kind: MediaKind;
  status: "uploading" | "ready";
  storage_driver: Driver;
  storage_key: string;
  mime_type: string;
  file_size: number;
  chunk_size: number;
  chunk_count: number;
  original_name: string | null;
  sort_order: number;
  created_at: Date;
};

const ALLOWED: Record<string, { kinds: MediaKind[]; maxBytes: number; mimes: RegExp }> = {
  image: {
    kinds: ["photo", "puzzle_piece", "puzzle_full"],
    maxBytes: 25 * 1024 * 1024,
    mimes: /^image\/(jpeg|png|webp|gif|heic|heif|avif)$/,
  },
  video: { kinds: ["video"], maxBytes: 500 * 1024 * 1024, mimes: /^video\/(mp4|quicktime|webm|x-m4v)$/ },
  audio: { kinds: ["audio", "music"], maxBytes: 40 * 1024 * 1024, mimes: /^audio\/(mpeg|mp3|mp4|aac|x-m4a|m4a|wav|x-wav|ogg)$/ },
};

function validate(kind: MediaKind, mimeType: string, size: number) {
  const group = Object.values(ALLOWED).find((g) => g.kinds.includes(kind));
  if (!group) throw new HttpError(400, "Type de média invalide.");
  if (!group.mimes.test(mimeType)) throw new HttpError(415, `Format de fichier non pris en charge (${mimeType || "inconnu"}).`);
  if (!Number.isFinite(size) || size <= 0) throw new HttpError(400, "Fichier vide.");
  if (size > group.maxBytes) throw new HttpError(413, `Fichier trop volumineux (max ${Math.round(group.maxBytes / 1024 / 1024)} Mo).`);
}

/** Vérifie la signature binaire des premiers octets (protection contre un faux type MIME). */
function sniffMatches(mimeType: string, head: Buffer): boolean {
  const hex = head.subarray(0, 16).toString("hex");
  const ascii = head.subarray(0, 16).toString("latin1");
  if (mimeType === "image/jpeg") return hex.startsWith("ffd8ff");
  if (mimeType === "image/png") return hex.startsWith("89504e47");
  if (mimeType === "image/gif") return ascii.startsWith("GIF8");
  if (mimeType === "image/webp") return ascii.startsWith("RIFF") && ascii.slice(8, 12) === "WEBP";
  if (/^(image\/(heic|heif|avif)|video\/(mp4|quicktime|x-m4v)|audio\/(mp4|x-m4a|m4a|aac))$/.test(mimeType)) {
    // Conteneurs ISO BMFF : "ftyp" en position 4 (ou atomes QuickTime). L'AAC brut commence par fff1/fff9.
    return ascii.slice(4, 8) === "ftyp" || ["moov", "mdat", "wide", "free", "skip"].includes(ascii.slice(4, 8)) || hex.startsWith("fff");
  }
  if (mimeType === "video/webm") return hex.startsWith("1a45dfa3");
  if (/^audio\/(mpeg|mp3)$/.test(mimeType)) return ascii.startsWith("ID3") || hex.startsWith("fff") || hex.startsWith("ffe");
  if (/^audio\/(wav|x-wav)$/.test(mimeType)) return ascii.startsWith("RIFF");
  if (mimeType === "audio/ogg") return ascii.startsWith("OggS");
  return false;
}

export async function createMedia(input: {
  kind: MediaKind;
  mimeType: string;
  fileSize: number;
  calendarDayId?: number | null;
  originalName?: string | null;
}): Promise<MediaRow> {
  validate(input.kind, input.mimeType, input.fileSize);
  // Ménage : envois abandonnés depuis plus d'un jour.
  const stale = await query<{ id: string }>("select id from media where status = 'uploading' and created_at < now() - interval '1 day'");
  for (const s of stale) await deleteMedia(s.id).catch(() => {});
  const driver = activeDriver();
  const chunkCount = Math.ceil(input.fileSize / CHUNK_SIZE);
  const order = input.calendarDayId
    ? ((await queryOne<{ n: number }>("select coalesce(max(sort_order), -1)::int + 1 as n from media where calendar_day_id = $1", [input.calendarDayId]))?.n ?? 0)
    : 0;
  const row = await queryOne<MediaRow>(
    `insert into media (calendar_day_id, kind, storage_driver, storage_key, mime_type, file_size, chunk_size, chunk_count, original_name, sort_order)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) returning *`,
    [
      input.calendarDayId ?? null,
      input.kind,
      driver,
      randomToken(24),
      input.mimeType,
      input.fileSize,
      CHUNK_SIZE,
      chunkCount,
      input.originalName?.slice(0, 200) ?? null,
      order,
    ],
  );
  return row!;
}

export async function getMedia(id: string): Promise<MediaRow | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  return queryOne<MediaRow>("select * from media where id = $1", [id]);
}

export async function uploadChunk(mediaId: string, idx: number, data: Buffer) {
  const m = await getMedia(mediaId);
  if (!m) throw new HttpError(404, "Média introuvable.");
  if (m.status !== "uploading") throw new HttpError(409, "Ce média est déjà finalisé.");
  if (!Number.isInteger(idx) || idx < 0 || idx >= m.chunk_count) throw new HttpError(400, "Morceau invalide.");
  const expected = idx === m.chunk_count - 1 ? m.file_size - idx * m.chunk_size : m.chunk_size;
  if (data.length !== expected) throw new HttpError(400, `Taille de morceau inattendue (${data.length} au lieu de ${expected}).`);
  if (idx === 0 && !sniffMatches(m.mime_type, data)) throw new HttpError(415, "Le contenu du fichier ne correspond pas à son type.");
  await putChunk(m.storage_driver, m.id, m.storage_key, idx, data);
}

export async function completeMedia(mediaId: string): Promise<MediaRow> {
  const m = await getMedia(mediaId);
  if (!m) throw new HttpError(404, "Média introuvable.");
  const n = await countChunks(m.storage_driver, m.id);
  if (n !== null && n !== m.chunk_count) throw new HttpError(400, "Envoi incomplet, merci de réessayer.");
  await query("update media set status = 'ready' where id = $1", [m.id]);
  return { ...m, status: "ready" };
}

/** Enregistre un petit fichier en une fois (pièces du puzzle, image finale). */
export async function storeSmallFile(kind: MediaKind, mimeType: string, data: Buffer): Promise<MediaRow> {
  if (data.length > CHUNK_SIZE) throw new HttpError(413, "Fichier trop volumineux.");
  if (!sniffMatches(mimeType, data)) throw new HttpError(415, "Le contenu du fichier ne correspond pas à son type.");
  const m = await createMedia({ kind, mimeType, fileSize: data.length });
  await putChunk(m.storage_driver, m.id, m.storage_key, 0, data);
  return completeMedia(m.id);
}

export async function deleteMedia(mediaId: string) {
  const m = await getMedia(mediaId);
  if (!m) throw new HttpError(404, "Média introuvable.");
  await transaction(async (c) => {
    await c.query("update settings set music_media_id = null where music_media_id = $1", [m.id]);
    await c.query("update settings set puzzle_image_media_id = null where puzzle_image_media_id = $1", [m.id]);
    await c.query("delete from media where id = $1", [m.id]);
  });
  await removeChunks(m.storage_driver, m.storage_key, m.chunk_count);
}

/** Règles d'accès d'un média — appliquées à chaque lecture. */
export async function canAccess(session: Session, m: MediaRow): Promise<boolean> {
  if (session.role === "admin") return true;
  if (m.status !== "ready") return false;
  switch (m.kind) {
    case "photo":
    case "video":
    case "audio": {
      if (!m.calendar_day_id) return false;
      const d = await queryOne<{ unlock_at: Date; publication_status: "draft" | "published" }>(
        "select unlock_at, publication_status from calendar_days where id = $1",
        [m.calendar_day_id],
      );
      return !!d && isAvailable(d, serverNow());
    }
    case "puzzle_piece": {
      const r = await queryOne<{ ok: boolean }>(
        `select exists(
           select 1 from puzzle_pieces pp join user_progress p on p.calendar_day_id = pp.calendar_day_id
            where pp.media_id = $1 and p.user_id = $2) as ok`,
        [m.id, session.userId],
      );
      return !!r?.ok;
    }
    case "puzzle_full": {
      const r = await queryOne<{ n: number }>("select count(*)::int as n from user_progress where user_id = $1", [session.userId]);
      return (r?.n ?? 0) >= 24;
    }
    case "music": {
      const r = await queryOne<{ ok: boolean }>("select (music_enabled and music_media_id = $1) as ok from settings where id = 1", [m.id]);
      return !!r?.ok;
    }
  }
  return false;
}

/**
 * Réponse HTTP d'un média avec prise en charge des requêtes Range (lecture vidéo sur Safari iOS).
 * Une plage est servie au plus jusqu'à la fin du morceau concerné : les navigateurs redemandent la suite.
 */
export async function mediaResponse(m: MediaRow, rangeHeader: string | null): Promise<Response> {
  const size = m.file_size;
  const headers = new Headers({
    "Content-Type": m.mime_type,
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, max-age=3600",
    "X-Content-Type-Options": "nosniff",
    "Content-Disposition": "inline",
    ETag: `"${m.id}"`,
  });

  if (rangeHeader) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
    if (!match || (match[1] === "" && match[2] === "")) {
      headers.set("Content-Range", `bytes */${size}`);
      return new Response(null, { status: 416, headers });
    }
    let start: number;
    let end: number;
    if (match[1] === "") {
      // Suffixe : les N derniers octets.
      start = Math.max(0, size - Number(match[2]));
      end = size - 1;
    } else {
      start = Number(match[1]);
      end = match[2] === "" ? size - 1 : Math.min(Number(match[2]), size - 1);
    }
    if (start >= size || start > end) {
      headers.set("Content-Range", `bytes */${size}`);
      return new Response(null, { status: 416, headers });
    }
    const idx = Math.floor(start / m.chunk_size);
    const chunkStart = idx * m.chunk_size;
    end = Math.min(end, chunkStart + m.chunk_size - 1);
    const chunk = await getChunk(m.storage_driver, m.id, m.storage_key, idx);
    const body = chunk.subarray(start - chunkStart, end - chunkStart + 1);
    headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
    headers.set("Content-Length", String(body.length));
    return new Response(new Uint8Array(body), { status: 206, headers });
  }

  headers.set("Content-Length", String(size));
  if (m.chunk_count === 1) {
    const chunk = await getChunk(m.storage_driver, m.id, m.storage_key, 0);
    return new Response(new Uint8Array(chunk), { status: 200, headers });
  }
  let i = 0;
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (i >= m.chunk_count) {
        controller.close();
        return;
      }
      const chunk = await getChunk(m.storage_driver, m.id, m.storage_key, i++);
      controller.enqueue(new Uint8Array(chunk));
    },
  });
  return new Response(stream, { status: 200, headers });
}
