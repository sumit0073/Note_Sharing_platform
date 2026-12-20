"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { Bell, BellOff, ChevronRight, X } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";

import { createNotificationStore, NOTIFICATION_PREVIEW_LIMIT } from "@/lib/notification-store";

const NotificationContext = createContext<ReturnType<typeof createNotificationStore> | null>(null);
export function NotificationsProvider({ children }: { children: React.ReactNode }) {
  const { data, status } = useSession();
  const userId = status === "authenticated" ? data?.user?.id : undefined;
  // The store is scoped to this browser session and replaced on account changes.
  // Children are not remounted when the session initializes or changes.
  const store = useMemo(() => createNotificationStore(Boolean(userId), status === "loading"), [userId, status]);
  useEffect(() => { void store.load(); }, [store]);
  return <NotificationContext.Provider value={store}>{children}</NotificationContext.Provider>;
}

function useNotifications() {
  const store = useContext(NotificationContext);
  if (!store) throw new Error("NotificationsProvider is required");
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  return { ...snapshot, load: store.load, action: store.action };
}

function NotificationNotice({ loading, error, empty, retry }: { loading: boolean; error: string; empty: boolean; retry: () => void }) {
  if (loading) return <p role="status" className="px-3 py-6 text-center text-sm text-muted">Loading notifications…</p>;
  if (empty && error) return (
    <div className="p-5 text-center text-sm">
      <p role="alert" className="text-terracotta">{error}</p>
      <button type="button" className="mt-3 rounded-full border px-3 py-1.5" onClick={retry}>Try again</button>
    </div>
  );
  if (empty) return (
    <div className="flex flex-col items-center gap-2 p-6 text-center text-sm text-muted">
      <BellOff size={24} aria-hidden="true" />
      <p>You&apos;re all caught up.</p>
    </div>
  );
  return null;
}

export function Notifications() {
  const { entries, loading, error, updating, load, action } = useNotifications();
  const [category, setCategory] = useState("All");
  useEffect(() => { void load(); }, [load]);
  const unread = entries.filter((entry) => !entry.read).length;
  const shown = entries.filter((entry) => category === "All" || (category === "Unread" && !entry.read) || entry.category === category);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-serif text-2xl">Notifications</h2>
          <p className="text-sm text-muted">{unread} unread</p>
        </div>
        <button type="button" className="rounded-full border px-3 py-1.5 text-sm disabled:opacity-50" disabled={updating || loading || unread === 0} onClick={() => void action("all")}>Mark all read</button>
      </div>
      <div className="flex flex-wrap gap-1">
        {["All", "Unread", "Documents", "Suggestions", "Applications"].map((c) => (
          <button type="button" key={c} aria-pressed={category === c} onClick={() => setCategory(c)} className={`rounded-full px-3 py-1 text-sm ${category === c ? "bg-leaf text-forest-dark" : "border"}`}>{c}</button>
        ))}
      </div>
      <NotificationNotice loading={loading} error={error} empty={shown.length === 0} retry={() => void load(true)} />
      {!loading && shown.map((e) => (
        <article key={e.id} className={`rounded-xl border p-3 ${e.read ? "bg-paper" : "bg-leaf"}`}>
          <Link href={e.href} onClick={() => { if (!e.read) void action("read", e.id); }} className="font-medium">{e.title}</Link>
          <p className="text-sm text-muted">{e.body}</p>
          <div className="mt-2 flex flex-wrap gap-3 text-xs text-muted">
            <span>{new Date(e.date).toLocaleDateString()}</span>
            <button type="button" disabled={updating} onClick={() => void action(e.read ? "unread" : "read", e.id)}>{e.read ? "Mark unread" : "Mark read"}</button>
            <button type="button" disabled={updating} onClick={() => void action("remove", e.id)}>Remove</button>
          </div>
        </article>
      ))}
      {error && shown.length > 0 && <p role="alert" className="text-sm text-terracotta">{error}</p>}
    </div>
  );
}

export function NotificationBell() {
  const { entries, loading, error, updating, load, action } = useNotifications();
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const [panelPath, setPanelPath] = useState(pathname);
  const panelId = useId();
  const wrapper = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const unread = entries.filter((entry) => !entry.read).length;

  if (pathname !== panelPath) {
    setPanelPath(pathname);
    if (open) setOpen(false);
  }

  const close = useCallback((restoreFocus = false) => {
    setOpen(false);
    if (restoreFocus) trigger.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (!open) return;
    function pointer(event: PointerEvent) {
      if (!wrapper.current?.contains(event.target as Node)) close();
    }
    function keyboard(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        close(true);
      }
    }
    document.addEventListener("pointerdown", pointer);
    document.addEventListener("keydown", keyboard);
    return () => {
      document.removeEventListener("pointerdown", pointer);
      document.removeEventListener("keydown", keyboard);
    };
  }, [open, close]);

  const preview = entries.slice(0, NOTIFICATION_PREVIEW_LIMIT);
  const accessibleLabel = unread > 0 ? `Quick notifications, ${unread} unread` : "Quick notifications";
  return (
    <div ref={wrapper} className="shrink-0 sm:relative">
      <button
        ref={trigger} type="button" aria-label={accessibleLabel} title={accessibleLabel}
        aria-expanded={open} aria-controls={panelId}
        onClick={() => { if (!open) void load(); setOpen(!open); }}
        className="relative inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-line text-ink hover:bg-parchment focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
      >
        <Bell size={19} aria-hidden="true" />
        {unread > 0 && <span aria-hidden="true" className="absolute -right-0.5 -top-0.5 grid min-h-4 min-w-4 place-items-center rounded-full border border-paper bg-forest px-1 text-[10px] font-semibold leading-none text-white">{unread > 99 ? "99+" : unread}</span>}
      </button>
      <section
        id={panelId}
        aria-label="Quick notifications"
        hidden={!open}
        className="absolute inset-x-4 top-full z-50 mt-2 flex max-h-[min(32rem,calc(100dvh-5.5rem))] flex-col overflow-hidden rounded-2xl border border-line bg-paper text-ink shadow-xl sm:left-auto sm:right-0 sm:w-[min(360px,calc(100vw-2rem))]"
        style={open ? undefined : { display: "none" }}
      >
        <div className="flex shrink-0 items-start justify-between gap-2 border-b border-line p-4">
          <div>
            <h2 className="font-serif text-xl">Notifications</h2>
            <p className="text-xs text-muted">{unread} unread</p>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" disabled={updating || loading || unread === 0} onClick={() => void action("all")} className="rounded-full px-2 py-1 text-xs font-medium text-forest-dark hover:bg-leaf disabled:opacity-50">Mark all read</button>
            <button type="button" aria-label="Close quick notifications" className="rounded-full p-1.5 hover:bg-parchment" onClick={() => close(true)}><X size={18} aria-hidden="true" /></button>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <NotificationNotice loading={loading} error={error} empty={preview.length === 0} retry={() => void load(true)} />
          {!loading && preview.map((entry) => (
            <Link key={entry.id} href={entry.href}
              onClick={() => { if (!entry.read) void action("read", entry.id); close(); }}
              className={`flex items-start gap-3 border-b border-line p-3 hover:bg-parchment focus-visible:outline-2 focus-visible:outline-forest ${entry.read ? "" : "bg-leaf/60"}`}
            >
              <span className={`mt-2 size-2 shrink-0 rounded-full ${entry.read ? "bg-transparent" : "bg-forest"}`} aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className={`block text-sm ${entry.read ? "font-medium" : "font-semibold"}`}>{entry.title}</span>
                <span className="mt-0.5 line-clamp-2 block text-xs text-muted">{entry.body}</span>
                <span className="mt-1 block text-[11px] text-muted">{new Date(entry.date).toLocaleDateString()}</span>
              </span>
              <ChevronRight size={14} className="mt-1 shrink-0 text-muted" aria-hidden="true" />
            </Link>
          ))}
          {error && preview.length > 0 && <p role="alert" className="p-3 text-sm text-terracotta">{error}</p>}
        </div>
        <Link href="/notifications" onClick={() => close()} className="flex shrink-0 items-center justify-center gap-1 border-t border-line p-3 text-center text-sm font-medium text-forest-dark hover:bg-parchment">View all notifications <ChevronRight size={16} aria-hidden="true" /></Link>
      </section>
    </div>
  );
}
