import { requireActivePageUser } from "@/lib/session";
import { Workspace } from "@/components/workspace";
import { RoleApplications } from "@/components/role-applications";
export default async function Page() {
  const user = await requireActivePageUser("/profile/applications");
  return (
    <Workspace user={user} active="/profile">
      <h1 className="mb-4 font-serif text-4xl">Role applications</h1>
      <RoleApplications currentRole={user.role} />
    </Workspace>
  );
}
