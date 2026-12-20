import { signOut } from "@/auth";
import type { Session } from "next-auth";
import { BrandLogo } from "@/components/brand-logo";
import { NotificationBell } from "@/components/notification-bell";
import { ThemeToggle } from "@/components/appearance";
import { MobileNav, type MobileNavLink } from "@/components/mobile-nav";
import Link from "next/link";
import { dashboardForRole } from "@/lib/permissions";
import { mobileWorkspaceLinks } from "@/lib/workspace-navigation";
import { ROLE_LABELS } from "@/lib/constants";

const desktopLinks = [
  { href: "/explore", label: "Explore" },
  { href: "/search", label: "Search" },
  { href: "/upload", label: "Upload" },
  { href: "/library", label: "Library" },
  { href: "/support", label: "Support" },
];

export function SiteHeader({ session }: { session: Session | null }) {

  const mobileLinks: MobileNavLink[] = session?.user
    ? mobileWorkspaceLinks(session.user.role)
    : [
        { href: "/explore", label: "Explore", icon: "explore" },
        { href: "/search", label: "Search", icon: "search" },
        { href: "/upload", label: "Upload", icon: "upload" },
        { href: "/library", label: "Library", icon: "bookmark" },
        { href: "/support", label: "Support", icon: "support" },
        { href: "/login", label: "Log in", icon: "login" },
        { href: "/register", label: "Join", icon: "register", tone: "cta" },
      ];

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper/90 backdrop-blur">
      <div className="relative mx-auto flex max-w-6xl items-center gap-2 px-4 py-3 sm:gap-4">
        <BrandLogo size="md" showTagline priority className="min-w-0 shrink [&>span>span]:truncate" />
        <div className="ml-auto flex min-w-0 items-center gap-2 sm:gap-3 xl:gap-5">
          <nav
            className="hidden items-center gap-3 text-sm lg:flex xl:gap-5"
            aria-label="Primary"
          >
            {desktopLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="text-muted hover:text-ink"
              >
                {link.label}
              </Link>
            ))}
            {session?.user.role === "ADMIN" && (
              <Link href="/admin" className="text-terracotta hover:text-ink">
                Admin
              </Link>
            )}
          </nav>
          <div className="hidden items-center gap-2 text-sm lg:flex">
            {session?.user ? (
              <>
                <Link
                  href={dashboardForRole(session.user.role)}
                  className="max-w-[120px] truncate text-muted hover:text-ink"
                >
                  {session.user.name}
                </Link>
                <form
                  action={async () => {
                    "use server";
                    await signOut({ redirectTo: "/" });
                  }}
                >
                  <button className="rounded-full border border-line px-3 py-1.5 hover:bg-parchment">
                    Log out
                  </button>
                </form>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="px-3 py-1.5 text-muted hover:text-ink"
                >
                  Log in
                </Link>
                <Link
                  href="/register"
                  className="rounded-full bg-forest px-3 py-1.5 text-white hover:bg-forest-dark"
                >
                  Join
                </Link>
              </>
            )}
          </div>
          {session?.user && <NotificationBell />}
          <ThemeToggle />
          <MobileNav
            links={mobileLinks}
            signedIn={Boolean(session?.user)}
            userName={session?.user?.name}
            roleLabel={
              session?.user?.role ? ROLE_LABELS[session.user.role] : undefined
            }
          />
        </div>
      </div>
    </header>
  );
}
