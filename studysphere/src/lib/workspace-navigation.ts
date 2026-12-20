import { dashboardForRole } from "@/lib/permissions";

export type NavigationIcon =
  | "dashboard"
  | "explore"
  | "search"
  | "bookmark"
  | "uploads"
  | "upload"
  | "suggestions"
  | "notifications"
  | "profile"
  | "guidelines"
  | "support"
  | "login"
  | "register";

export type WorkspaceLink = {
  href: string;
  label: string;
  icon: NavigationIcon;
};

export function workspaceLinks(role?: string | null): WorkspaceLink[] {
  return [
    { href: dashboardForRole(role), label: "Dashboard", icon: "dashboard" },
    { href: "/explore", label: "Explore documents", icon: "explore" },
    { href: "/library", label: "My bookmarks", icon: "bookmark" },
    { href: "/my-uploads", label: "My uploads", icon: "uploads" },
    { href: "/my-suggestions", label: "My suggestions", icon: "suggestions" },
    { href: "/notifications", label: "Notifications", icon: "notifications" },
    { href: "/profile", label: "Profile & settings", icon: "profile" },
    { href: "/guidelines", label: "Guidelines", icon: "guidelines" },
    { href: "/support", label: "Support", icon: "support" },
  ];
}

export function mobileWorkspaceLinks(role?: string | null): WorkspaceLink[] {
  const [dashboard, explore, ...other] = workspaceLinks(role);
  return [
    dashboard,
    explore,
    { href: "/search", label: "Search", icon: "search" },
    { href: "/upload", label: "Upload document", icon: "upload" },
    ...other,
  ];
}

export function navigationLinkActive(path: string, href: string) {
  return path === href || (href !== "/" && path.startsWith(href + "/"));
}
