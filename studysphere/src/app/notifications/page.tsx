import { requireActivePageUser } from "@/lib/session";
import { Workspace } from "@/components/workspace";
import { Notifications } from "@/components/notification-bell";
export default async function Page() {
  const user = await requireActivePageUser("/notifications");
  return (
    <Workspace user={user} active="/notifications">
      <div className="rounded-2xl border bg-paper p-5">
        <Notifications />
      </div>
    </Workspace>
  );
}
