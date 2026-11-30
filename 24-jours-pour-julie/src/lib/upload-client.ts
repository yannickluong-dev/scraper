"use client";

/** Outils d'envoi de médias côté administrateur (navigateur). */

const EXT_MIME: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  heic: "image/heic",
  heif: "image/heif",
  mp4: "video/mp4",
  m4v: "video/x-m4v",
  mov: "video/quicktime",
  webm: "video/webm",
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  aac: "audio/aac",
  wav: "audio/wav",
  ogg: "audio/ogg",
};

export function guessMime(file: File): string {
  if (file.type) return file.type;
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return EXT_MIME[ext] ?? "application/octet-stream";
}

async function loadImage(file: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    return img;
  } finally {
    // L'image décodée reste utilisable après révocation.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

function canvasToBlob(canvas: HTMLCanvasElement, type = "image/jpeg", quality = 0.86): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Conversion impossible"))), type, quality));
}

/**
 * Compresse une photo (max 2400 px, JPEG). Les photos HEIC de l'iPhone sont converties
 * si le navigateur sait les lire (Safari). En cas d'échec, le fichier d'origine est conservé.
 */
export async function compressImage(file: File, maxSide = 2400): Promise<File> {
  const mime = guessMime(file);
  if (mime === "image/gif") return file;
  try {
    const img = await loadImage(file);
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.round(img.naturalWidth * scale);
    const h = Math.round(img.naturalHeight * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    const blob = await canvasToBlob(canvas);
    if (blob.size >= file.size && mime === "image/jpeg") return file;
    return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return file;
  }
}

async function withRetry<T>(fn: () => Promise<T>, tries = 4): Promise<T> {
  let last: unknown;
  for (let i = 0; i < tries; i++) {
    try {
      return await fn();
    } catch (e) {
      last = e;
      if (e instanceof Error && /\b(4\d\d)\b/.test(e.message) && !/\b(408|429)\b/.test(e.message)) break;
      await new Promise((r) => setTimeout(r, 600 * 2 ** i));
    }
  }
  throw last;
}

async function api(url: string, init: RequestInit) {
  const r = await fetch(url, init);
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${data.error || "Erreur"} (${r.status})`);
  return data;
}

export type UploadResult = { id: string; kind: string; mimeType: string; url: string };

/** Envoi par morceaux (contourne la limite de 4,5 Mo des fonctions Vercel). */
export async function uploadMedia(
  file: File,
  opts: { kind: "photo" | "video" | "audio" | "music"; day?: number },
  onProgress?: (ratio: number) => void,
): Promise<UploadResult> {
  const mimeType = guessMime(file);
  const init = await api("/api/admin/media", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind: opts.kind, mimeType, fileSize: file.size, day: opts.day, originalName: file.name }),
  });
  const { id, chunkSize, chunkCount } = init as { id: string; chunkSize: number; chunkCount: number };
  for (let i = 0; i < chunkCount; i++) {
    const part = file.slice(i * chunkSize, Math.min(file.size, (i + 1) * chunkSize));
    await withRetry(() =>
      api(`/api/admin/media/${id}/chunks/${i}`, { method: "PUT", headers: { "Content-Type": "application/octet-stream" }, body: part }),
    );
    onProgress?.((i + 1) / chunkCount);
  }
  return api(`/api/admin/media/${id}/complete`, { method: "POST" });
}

export async function deleteMedia(id: string) {
  await api(`/api/admin/media/${id}`, { method: "DELETE" });
}

/**
 * Prépare le puzzle : recadrage au format 2:3, image complète 1200 × 1800
 * et 24 pièces de 300 × 300 (grille 4 colonnes × 6 lignes).
 */
export async function slicePuzzle(file: File): Promise<{ full: Blob; pieces: Blob[]; preview: string }> {
  const img = await loadImage(file);
  const W = 1200;
  const H = 1800;
  const targetRatio = W / H;
  const srcRatio = img.naturalWidth / img.naturalHeight;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  if (srcRatio > targetRatio) sw = Math.round(sh * targetRatio);
  else sh = Math.round(sw / targetRatio);
  const sx = Math.round((img.naturalWidth - sw) / 2);
  const sy = Math.round((img.naturalHeight - sh) / 2);

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, W, H);
  const full = await canvasToBlob(canvas, "image/jpeg", 0.85);

  const pieces: Blob[] = [];
  const pw = W / 4;
  const ph = H / 6;
  const pc = document.createElement("canvas");
  pc.width = pw;
  pc.height = ph;
  const pctx = pc.getContext("2d")!;
  for (let pos = 0; pos < 24; pos++) {
    const col = pos % 4;
    const row = Math.floor(pos / 4);
    pctx.clearRect(0, 0, pw, ph);
    pctx.drawImage(canvas, col * pw, row * ph, pw, ph, 0, 0, pw, ph);
    pieces.push(await canvasToBlob(pc, "image/jpeg", 0.85));
  }
  return { full, pieces, preview: canvas.toDataURL("image/jpeg", 0.6) };
}

export async function uploadPuzzle(full: Blob, pieces: Blob[]) {
  const form = new FormData();
  form.append("full", new File([full], "full.jpg", { type: "image/jpeg" }));
  pieces.forEach((b, i) => form.append(`piece_${i}`, new File([b], `piece_${i}.jpg`, { type: "image/jpeg" })));
  return api("/api/admin/puzzle", { method: "POST", body: form });
}
