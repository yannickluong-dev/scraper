import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getAdminCalendar } from "@/lib/calendar";
import { queryOne } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { activeDriver } from "@/lib/storage";
import AdminDashboard from "@/components/admin/AdminDashboard";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  if (!(await getSession("admin"))) redirect("/admin/connexion");
  const [cal, settings, recipient] = await Promise.all([
    getAdminCalendar(),
    getSettings(),
    queryOne<{ id: string }>("select id from users where role = 'recipient'"),
  ]);
  return (
    <AdminDashboard
      days={cal.days}
      serverNow={cal.serverNow}
      timezone={settings.timezone}
      chapters={settings.chapters}
      storageDriver={activeDriver()}
      hasPuzzleImage={!!settings.puzzleImageMediaId}
      recipientConfigured={!!recipient}
    />
  );
}
