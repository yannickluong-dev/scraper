import { requireSession } from "@/lib/auth";
import { getAdminCalendar } from "@/lib/calendar";
import { handler, json } from "@/lib/http";

export const dynamic = "force-dynamic";

export const GET = handler(async () => {
  await requireSession("admin");
  return json(await getAdminCalendar());
});
