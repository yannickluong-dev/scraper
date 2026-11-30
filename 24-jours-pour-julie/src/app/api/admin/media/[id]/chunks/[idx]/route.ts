import { requireSession } from "@/lib/auth";
import { assertSameOrigin, handler, HttpError, json } from "@/lib/http";
import { uploadChunk } from "@/lib/media";
import { CHUNK_SIZE } from "@/lib/storage";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export const PUT = handler<{ params: Promise<{ id: string; idx: string }> }>(async (req, { params }) => {
  assertSameOrigin(req);
  await requireSession("admin");
  const { id, idx } = await params;
  const declared = Number(req.headers.get("content-length") || 0);
  if (declared > CHUNK_SIZE) throw new HttpError(413, "Morceau trop volumineux.");
  const buf = Buffer.from(await req.arrayBuffer());
  if (buf.length > CHUNK_SIZE) throw new HttpError(413, "Morceau trop volumineux.");
  await uploadChunk(id, Number(idx), buf);
  return json({ ok: true });
});
