import type { ActiveUser } from "@/lib/session";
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
        {children}
      </section>
    </div>
  );
}
