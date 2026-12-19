import { redirect } from "next/navigation";
import { requireActivePageUser } from "@/lib/session";
import { dashboardForRole } from "@/lib/permissions";
import { WorkspaceDashboard } from "@/components/workspace-dashboard";
export default async function TeacherDashboard() {
  const user = await requireActivePageUser("/teacher");
  if (user.role !== "TEACHER") redirect(dashboardForRole(user.role));
  return <WorkspaceDashboard user={user} />;
}
