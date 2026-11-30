import { requireSession } from "@/lib/auth";
import { getVouchersForUser } from "@/lib/calendar";
import { handler, json } from "@/lib/http";

export const dynamic = "force-dynamic";

export const GET = handler(async () => {
  const s = await requireSession("recipient");
  return json({ vouchers: await getVouchersForUser(s.userId) });
});
