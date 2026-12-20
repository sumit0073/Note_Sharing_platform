"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { LogOut, Menu, X } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { NavigationIcon } from "./navigation-icon";
import {
  navigationLinkActive,
  type NavigationIcon as IconName,
} from "@/lib/workspace-navigation";

export type MobileNavLink = {
  href: string;
  label: string;
  icon?: IconName;
  tone?: "default" | "accent" | "cta";
};

type MobileNavProps = {
  links: MobileNavLink[];
  signedIn?: boolean;
  userName?: string | null;
  roleLabel?: string;
};

export function MobileNav({
  links,
  signedIn = false,
  userName,
  roleLabel,
}: MobileNavProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [menuPathname, setMenuPathname] = useState(pathname);
  const panelId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDialogElement>(null);

  if (pathname !== menuPathname) {
    setMenuPathname(pathname);
    if (open) setOpen(false);
  }

  const close = useCallback(() => {
    const dialog = panelRef.current;
    if (dialog?.open) dialog.close();
    setOpen(false);
    buttonRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const dialog = panelRef.current;
    if (!open || !dialog) return;
    if (!dialog.open) dialog.showModal();
    // Native modal dialog traps focus and makes the page behind it inert.
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const media = window.matchMedia("(min-width: 1024px)");
    function resize() {
      if (media.matches) close();
    }
    media.addEventListener("change", resize);
    resize();
    return () => {
      media.removeEventListener("change", resize);
      document.body.style.overflow = previousOverflow;
      if (dialog.open) dialog.close();
    };
  }, [open, close]);

  return (
    <div className="lg:hidden">
      <button
        ref={buttonRef}
        type="button"
        className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-line text-ink hover:bg-parchment focus-visible:outline-2 focus-visible:outline-forest"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? "Close navigation menu" : "Open navigation menu"}
        onClick={() => setOpen(true)}
      >
        <Menu className="h-5 w-5" aria-hidden="true" />
      </button>
      <dialog
        id={panelId}
        ref={panelRef}
        aria-label="Site navigation"
        className="mobile-navigation-drawer fixed inset-y-0 left-0 right-auto m-0 h-dvh max-h-none w-[min(88vw,340px)] max-w-none overflow-hidden border-r border-line bg-paper p-0 text-ink shadow-2xl backdrop:bg-black/50"
        onClose={close}
        onCancel={(event) => {
          event.preventDefault();
          close();
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
      >
        <div className="flex h-full min-h-0 flex-col bg-paper">
          <div className="flex items-center justify-between gap-3 border-b border-line p-4">
            <p className="font-serif text-2xl">StudySphere</p>
            <button
              type="button"
              aria-label="Close navigation menu"
              onClick={close}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line text-ink hover:bg-parchment focus-visible:outline-2 focus-visible:outline-forest"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          {signedIn && (
            <div className="flex items-center gap-3 border-b border-line px-4 py-4">
              <div
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-leaf font-semibold text-forest-dark"
                aria-hidden="true"
              >
                {userName?.trim().slice(0, 1).toUpperCase() || "U"}
              </div>
              <div className="min-w-0">
                <p className="truncate font-medium">
                  {userName || "My account"}
                </p>
                {roleLabel && <p className="text-sm text-muted">{roleLabel}</p>}
              </div>
            </div>
          )}
          <nav
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3"
            aria-label={signedIn ? "Workspace navigation" : "Mobile navigation"}
          >
            {links.map((link) => {
              const active = navigationLinkActive(pathname, link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={active ? "page" : undefined}
                  onClick={close}
                  className={
                    "my-0.5 flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-forest " +
                    (link.tone === "cta"
                      ? "bg-forest text-white hover:bg-forest-dark"
                      : active
                        ? "bg-leaf text-forest-dark"
                        : link.tone === "accent"
                          ? "text-terracotta hover:bg-parchment"
                          : "text-muted hover:bg-parchment hover:text-ink")
                  }
                >
                  <NavigationIcon name={link.icon} />
                  <span>{link.label}</span>
                </Link>
              );
            })}
          </nav>
          {signedIn && (
            <div className="border-t border-line p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <button
                type="button"
                onClick={() => {
                  close();
                  void signOut({ callbackUrl: "/" });
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm text-muted hover:bg-parchment hover:text-ink focus-visible:outline-2 focus-visible:outline-forest"
              >
                <LogOut className="h-5 w-5" aria-hidden="true" /> Log out
              </button>
            </div>
          )}
        </div>
      </dialog>
    </div>
  );
}
