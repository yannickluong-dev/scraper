import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getCalendarForUser } from "@/lib/calendar";
import Home from "@/components/Home";

export const dynamic = "force-dynamic";

export default async function Page() {
  const session = await getSession("recipient");
  if (!session) redirect("/connexion");
  const data = await getCalendarForUser(session.userId);
  return <Home data={data} />;
}
