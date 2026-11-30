import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import AdminLogin from "@/components/admin/AdminLogin";

export const dynamic = "force-dynamic";

export default async function AdminLoginPage() {
  if (await getSession("admin")) redirect("/admin");
  return <AdminLogin />;
}
