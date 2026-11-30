import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getAdminCalendar, getDayMediaAdmin } from "@/lib/calendar";
import { getSettings } from "@/lib/settings";
import DayEditor from "@/components/admin/DayEditor";

export const dynamic = "force-dynamic";

export default async function AdminDayPage({ params }: { params: Promise<{ day: string }> }) {
  if (!(await getSession("admin"))) redirect("/admin/connexion");
  const dayNumber = Number((await params).day);
  if (!Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > 24) notFound();
  const [cal, media, settings] = await Promise.all([getAdminCalendar(), getDayMediaAdmin(dayNumber), getSettings()]);
  const day = cal.days.find((d) => d.day === dayNumber);
  if (!day) notFound();
  return (
    <DayEditor
      key={day.day}
      initial={day}
      media={media}
      chapters={settings.chapters}
      timezone={settings.timezone}
    />
  );
}
