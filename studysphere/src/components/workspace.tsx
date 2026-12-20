import Link from "next/link";
import type { ActiveUser } from "@/lib/session";
import { NotificationBell } from "@/components/notification-bell";
import { WorkspaceSidebar } from "@/components/workspace-sidebar";

export function Workspace({
  user,
  active,
  children,
}: {
  user: ActiveUser;
  active: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto grid max-w-[1440px] gap-5 px-4 py-6 lg:grid-cols-[auto_minmax(0,1fr)] lg:px-8">
      <WorkspaceSidebar
        name={user.name ?? "User"}
        role={user.role}
        active={active}
      />
      <section className="min-w-0">
        <div className="mb-4 flex items-center justify-end gap-3">
          <NotificationBell />
          <Link
            href="/profile"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-leaf font-semibold text-forest-dark"
            aria-label="Profile"
          >
            {user.name?.slice(0, 1).toUpperCase() ?? "U"}
          </Link>
        </div>
        {children}
      </section>
    </div>
  );
}
