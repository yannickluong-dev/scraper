import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { activeDriver } from "@/lib/storage";
import SettingsForm from "@/components/admin/SettingsForm";

export const dynamic = "force-dynamic";

export default async function ReglagesPage() {
  if (!(await getSession("admin"))) redirect("/admin/connexion");
  const s = await getSettings();
  return <SettingsForm initial={s} storageDriver={activeDriver()} />;
}
