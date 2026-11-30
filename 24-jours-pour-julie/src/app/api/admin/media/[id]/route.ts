import { requireSession } from "@/lib/auth";
import { assertSameOrigin, handler, json } from "@/lib/http";
import { deleteMedia } from "@/lib/media";

export const dynamic = "force-dynamic";

export const DELETE = handler<{ params: Promise<{ id: string }> }>(async (req, { params }) => {
  assertSameOrigin(req);
  await requireSession("admin");
  await deleteMedia((await params).id);
  return json({ ok: true });
});
