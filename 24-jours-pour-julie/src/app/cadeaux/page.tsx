import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getVouchersForUser } from "@/lib/calendar";
import { getSettings } from "@/lib/settings";
import Vouchers from "@/components/Vouchers";

export const dynamic = "force-dynamic";

export default async function CadeauxPage() {
  const session = await getSession("recipient");
  if (!session) redirect("/connexion");
  const [vouchers, settings] = await Promise.all([getVouchersForUser(session.userId), getSettings()]);
  return <Vouchers initial={vouchers} snowEnabled={settings.snowEnabled} />;
}
