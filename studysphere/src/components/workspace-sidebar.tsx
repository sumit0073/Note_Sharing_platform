"use client";

import Link from "next/link";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useSyncExternalStore } from "react";
import { NavigationIcon } from "./navigation-icon";
import { workspaceLinks } from "@/lib/workspace-navigation";
import type { Role } from "@/lib/constants";

const KEY = "studysphere-sidebar-collapsed";
const CHANGE = "studysphere-sidebar-change";
let fallback = false;

function read() {
  try {
    return localStorage.getItem(KEY) === "true";
  } catch {
    return fallback;
  }
}
function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(CHANGE, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(CHANGE, callback);
  };
}
function write(collapsed: boolean) {
  fallback = collapsed;
  try {
    localStorage.setItem(KEY, String(collapsed));
  } catch {
    /* private browser storage */
  }
  window.dispatchEvent(new Event(CHANGE));
}

export function WorkspaceSidebar({
  name,
  role,
  active,
}: {
  name: string;
  role: Role;
  active: string;
}) {
  const collapsed = useSyncExternalStore(subscribe, read, () => false);

  return (
    <aside
      className={
        "hidden self-start rounded-2xl border border-line bg-paper p-2 lg:sticky lg:top-24 lg:block " +
        (collapsed ? "w-[64px]" : "w-[225px]")
      }
    >
      <div
        className={
          "flex items-center gap-2 border-b border-line pb-2 " +
          (collapsed ? "justify-center" : "justify-between px-2 pt-1")
        }
      >
        {!collapsed && (
          <div className="min-w-0">
            <p className="truncate font-medium">{name}</p>
            <p className="text-sm text-muted">
              {role === "TEACHER"
                ? "Verified teacher"
                : role === "STUDENT"
                  ? "Student"
                  : role.replaceAll("_", " ")}
            </p>
          </div>
        )}
        <button
          type="button"
          aria-expanded={!collapsed}
          aria-controls="desktop-workspace-nav"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          onClick={() => write(!collapsed)}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-parchment hover:text-forest-dark focus-visible:outline-2 focus-visible:outline-forest"
        >
          {collapsed ? (
            <PanelLeftOpen className="h-5 w-5" aria-hidden="true" />
          ) : (
            <PanelLeftClose className="h-5 w-5" aria-hidden="true" />
          )}
        </button>
      </div>
      <nav
        id="desktop-workspace-nav"
        aria-label="Workspace"
        className="flex flex-col gap-1 pt-2"
      >
        {workspaceLinks(role).map((link) => (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active === link.href ? "page" : undefined}
            aria-label={link.label}
            title={collapsed ? link.label : undefined}
            className={
              "flex items-center gap-3 rounded-xl py-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-forest " +
              (collapsed ? "justify-center px-1" : "px-3") +
              (active === link.href
                ? " bg-leaf text-forest-dark"
                : " text-muted hover:bg-parchment hover:text-ink")
            }
          >
            <NavigationIcon name={link.icon} />
            {!collapsed && <span>{link.label}</span>}
          </Link>
        ))}
      </nav>
    </aside>
  );
}
