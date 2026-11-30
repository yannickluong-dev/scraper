import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getPuzzleForUser } from "@/lib/calendar";
import { getSettings } from "@/lib/settings";
import PuzzleBoard from "@/components/PuzzleBoard";

export const dynamic = "force-dynamic";

export default async function PuzzlePage() {
  const session = await getSession("recipient");
  if (!session) redirect("/connexion");
  const [puzzle, settings] = await Promise.all([getPuzzleForUser(session.userId), getSettings()]);
  return <PuzzleBoard data={puzzle} snowEnabled={settings.snowEnabled} animations={settings.animationsEnabled} />;
}
