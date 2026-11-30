import { requireSession } from "@/lib/auth";
import { getAdminCalendar, getDayContentForAdmin, updateDay, type DayUpdate } from "@/lib/calendar";
import { assertSameOrigin, handler, json, parseDayParam, readJson } from "@/lib/http";

export const dynamic = "force-dynamic";

/** Aperçu administrateur d'une case — n'enregistre aucune progression. */
export const GET = handler<{ params: Promise<{ day: string }> }>(async (_req, { params }) => {
  await requireSession("admin");
  const day = parseDayParam((await params).day);
  return json(await getDayContentForAdmin(day));
});

export const PUT = handler<{ params: Promise<{ day: string }> }>(async (req, { params }) => {
  assertSameOrigin(req);
  await requireSession("admin");
  const day = parseDayParam((await params).day);
  await updateDay(day, await readJson<DayUpdate>(req));
  const cal = await getAdminCalendar();
  return json({ ok: true, day: cal.days.find((d) => d.day === day) });
});
