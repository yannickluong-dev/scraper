import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getPublicSettings } from "@/lib/settings";
import PinLogin from "@/components/PinLogin";

export const dynamic = "force-dynamic";

export default async function ConnexionPage() {
  if (await getSession("recipient")) redirect("/");
  const s = await getPublicSettings();
  return <PinLogin title={s.loginTitle} snowEnabled={s.snowEnabled} />;
}
