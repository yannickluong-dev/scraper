import { requireSession } from "@/lib/auth";
import { getUserProgress } from "@/lib/calendar";
import { handler, json } from "@/lib/http";

export const dynamic = "force-dynamic";

export const GET = handler(async () => {
  const s = await requireSession("recipient");
  const rows = await getUserProgress(s.userId);
  return json({
    openedCount: rows.length,
    total: 24,
    opened: rows.map((r) => ({ day: r.day_number, openedAt: r.opened_at.toISOString() })).sort((a, b) => a.day - b.day),
  });
});
