import { requireModeratorPageUser } from "@/lib/session";
import { RoleApplications } from "@/components/role-applications";
export default async function Page() {
  const user = await requireModeratorPageUser("/admin/role-applications");
  return (
    <>
      <h1 className="mb-4 font-serif text-3xl">Role applications</h1>
      <RoleApplications currentRole={user.role} review />
    </>
  );
}
