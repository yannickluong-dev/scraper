import { put, get, del } from "@vercel/blob";
import type { PoolClient } from "pg";
import { pool, ensureDb } from "./db";

/**
 * Les médias sont découpés en morceaux de 3 Mo :
 *  - chaque envoi reste sous la limite de 4,5 Mo des fonctions Vercel (vidéos iPhone volumineuses) ;
 *  - la lecture par plages (Range), indispensable aux vidéos sur Safari iOS, est simple et efficace.
 *
 * Deux pilotes :
 *  - "blob" : Vercel Blob (store privé recommandé). Les URL Blob ne sont jamais transmises au navigateur ;
 *  - "db"   : directement dans PostgreSQL (repli si Vercel Blob est indisponible, ex. erreur 403).
 */
export const CHUNK_SIZE = 3 * 1024 * 1024;

export type Driver = "blob" | "db";

export function activeDriver(): Driver {
  const forced = process.env.MEDIA_STORAGE;
  if (forced === "db" || forced === "blob") return forced;
  return process.env.BLOB_READ_WRITE_TOKEN ? "blob" : "db";
}

function blobAccess(): "private" | "public" {
  return process.env.BLOB_ACCESS === "public" ? "public" : "private";
}

function blobPath(storageKey: string, idx: number) {
  return `julie24/${storageKey}/${idx}`;
}

async function streamToBuffer(stream: ReadableStream<Uint8Array>): Promise<Buffer> {
  const chunks: Uint8Array[] = [];
  const reader = stream.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) chunks.push(value);
  }
  return Buffer.concat(chunks);
}

export async function putChunk(driver: Driver, mediaId: string, storageKey: string, idx: number, data: Buffer, client?: PoolClient) {
  if (driver === "db") {
    await ensureDb();
    await (client ?? pool()).query(
      "insert into media_chunks (media_id, idx, data) values ($1, $2, $3) on conflict (media_id, idx) do update set data = excluded.data",
      [mediaId, idx, data],
    );
    return;
  }
  await put(blobPath(storageKey, idx), data, {
    access: blobAccess(),
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/octet-stream",
    cacheControlMaxAge: 60,
  });
}

export async function getChunk(driver: Driver, mediaId: string, storageKey: string, idx: number): Promise<Buffer> {
  if (driver === "db") {
    await ensureDb();
    const r = await pool().query<{ data: Buffer }>("select data from media_chunks where media_id = $1 and idx = $2", [mediaId, idx]);
    if (!r.rows[0]) throw new Error(`Morceau manquant ${mediaId}#${idx}`);
    return r.rows[0].data;
  }
  const res = await get(blobPath(storageKey, idx), { access: blobAccess() });
  if (!res || res.statusCode !== 200) throw new Error(`Morceau manquant ${mediaId}#${idx}`);
  return streamToBuffer(res.stream);
}

export async function countChunks(driver: Driver, mediaId: string): Promise<number | null> {
  if (driver !== "db") return null;
  await ensureDb();
  const r = await pool().query<{ n: number }>("select count(*)::int as n from media_chunks where media_id = $1", [mediaId]);
  return r.rows[0].n;
}

export async function removeChunks(driver: Driver, storageKey: string, chunkCount: number) {
  // En mode "db", les morceaux sont supprimés en cascade avec la ligne media.
  if (driver !== "blob") return;
  const paths = Array.from({ length: chunkCount }, (_, i) => blobPath(storageKey, i));
  if (paths.length) await del(paths).catch((e) => console.error("Suppression Blob", e));
}
