import { redirect } from "next/navigation";
import { requireActivePageUser } from "@/lib/session";
import { dashboardForRole } from "@/lib/permissions";
import { WorkspaceDashboard } from "@/components/workspace-dashboard";
export default async function DashboardPage() {
  const user = await requireActivePageUser("/dashboard");
  if (user.role !== "STUDENT") redirect(dashboardForRole(user.role));
  return <WorkspaceDashboard user={user} />;
}
