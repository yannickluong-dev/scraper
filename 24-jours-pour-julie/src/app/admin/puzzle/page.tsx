import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getPuzzleForUser } from "@/lib/calendar";
import { getSettings } from "@/lib/settings";
import PuzzleAdmin from "@/components/admin/PuzzleAdmin";

export const dynamic = "force-dynamic";

export default async function AdminPuzzlePage() {
  if (!(await getSession("admin"))) redirect("/admin/connexion");
  const [puzzle, settings] = await Promise.all([getPuzzleForUser(null), getSettings()]);
  return <PuzzleAdmin pieces={puzzle.pieces} fullImageMediaId={settings.puzzleImageMediaId} finalMessage={settings.finalMessage} />;
}
