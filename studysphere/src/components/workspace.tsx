import Link from "next/link";
import { dashboardForRole } from "@/lib/permissions";
import type { ActiveUser } from "@/lib/session";
import { NotificationBell } from "@/components/notification-bell";
const links = [
  ["Explore documents", "/explore"],
  ["My bookmarks", "/library"],
  ["My uploads", "/my-uploads"],
  ["My suggestions", "/my-suggestions"],
  ["Notifications", "/notifications"],
  ["Profile & settings", "/profile"],
  ["Guidelines", "/guidelines"],
  ["Support", "/support"],
];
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
    <div className="mx-auto grid max-w-[1440px] gap-5 px-4 py-6 lg:grid-cols-[225px_minmax(0,1fr)] lg:px-8">
      <aside className="overflow-x-auto rounded-2xl border border-line bg-paper p-3 lg:sticky lg:top-24 lg:self-start">
        <div className="hidden border-b border-line p-3 lg:block">
          <p className="font-medium">{user.name}</p>
          <p className="text-sm text-muted">
            {user.role === "TEACHER"
              ? "Verified teacher"
              : user.role === "STUDENT"
                ? "Student"
                : user.role.replaceAll("_", " ")}
          </p>
        </div>
        <nav
          aria-label="Workspace"
          className="flex min-w-max gap-1 lg:min-w-0 lg:flex-col lg:pt-3"
        >
          {[["Dashboard", dashboardForRole(user.role)], ...links].map(
            ([label, href]) => (
              <Link
                key={href}
                aria-current={active === href ? "page" : undefined}
                href={href}
                className={`rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${active === href ? "bg-leaf text-forest-dark" : "text-muted hover:bg-parchment hover:text-ink"}`}
              >
                {label}
              </Link>
            ),
          )}
        </nav>
      </aside>
      <section className="min-w-0">
        <div className="mb-4 flex items-center justify-end gap-3">
          <NotificationBell />
          <Link
            href="/profile"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-leaf font-semibold text-forest"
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
