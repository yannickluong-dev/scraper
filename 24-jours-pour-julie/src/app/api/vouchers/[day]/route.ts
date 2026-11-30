import { requireSession } from "@/lib/auth";
import { setVoucherRedeemed } from "@/lib/calendar";
import { assertSameOrigin, handler, json, parseDayParam, readJson } from "@/lib/http";

export const dynamic = "force-dynamic";

/** Marque un bon cadeau comme utilisé (ou non). */
export const POST = handler<{ params: Promise<{ day: string }> }>(async (req, { params }) => {
  assertSameOrigin(req);
  const s = await requireSession("recipient");
  const day = parseDayParam((await params).day);
  const { redeemed } = await readJson<{ redeemed?: boolean }>(req);
  await setVoucherRedeemed(s.userId, day, !!redeemed);
  return json({ ok: true });
});
