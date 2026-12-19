"use client";
import Link from "next/link";
import { useEffect, useState, useCallback } from "react";
type Entry = {
  id: string;
  title: string;
  body: string;
  category: string;
  href: string;
  date: string;
  read: boolean;
};
export function Notifications({ compact = false }: { compact?: boolean }) {
  const [entries, setEntries] = useState<Entry[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [category, setCategory] = useState("All");
  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/notifications");
      const d = await r.json();
      if (!r.ok) throw Error(d.error);
      setEntries(d.data);
    } catch {
      setError("Notifications could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  async function action(action: string, id?: string) {
    setError("");
    try {
      const r = await fetch("/api/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, id }),
      });
      if (!r.ok) throw Error();
      await load();
    } catch {
      setError("Could not update notification.");
    }
  }
  const shown = entries
    .filter(
      (e) =>
        category === "All" ||
        (category === "Unread" && !e.read) ||
        e.category === category,
    )
    .slice(0, compact ? 5 : 100);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-serif text-2xl">Notifications</h2>
          <p className="text-sm text-muted">
            {entries.filter((e) => !e.read).length} unread
          </p>
        </div>
        <button
          className="rounded-full border px-3 py-1.5 text-sm"
          onClick={() => void action("all")}
        >
          Mark all read
        </button>
      </div>
      <div className="flex flex-wrap gap-1">
        {(compact
          ? ["All", "Unread"]
          : ["All", "Unread", "Documents", "Suggestions", "Applications"]
        ).map((c) => (
          <button
            key={c}
            onClick={() => setCategory(c)}
            className={`rounded-full px-3 py-1 text-sm ${category === c ? "bg-leaf text-forest" : "border"}`}
          >
            {c}
          </button>
        ))}
      </div>
      {loading ? (
        <p>Loading…</p>
      ) : shown.length === 0 ? (
        <p className="p-5 text-center text-muted">You&apos;re all caught up.</p>
      ) : (
        shown.map((e) => (
          <article
            key={e.id}
            className={`rounded-xl border p-3 ${e.read ? "bg-paper" : "bg-leaf"}`}
          >
            <Link
              href={e.href}
              onClick={() => void action("read", e.id)}
              className="font-medium"
            >
              {e.title}
            </Link>
            <p className="text-sm text-muted">{e.body}</p>
            <div className="mt-2 flex flex-wrap gap-3 text-xs text-muted">
              <span>{new Date(e.date).toLocaleDateString()}</span>
              <button
                onClick={() => void action(e.read ? "unread" : "read", e.id)}
              >
                {e.read ? "Mark unread" : "Mark read"}
              </button>
              <button onClick={() => void action("remove", e.id)}>
                Remove
              </button>
            </div>
          </article>
        ))
      )}
      {error && (
        <p role="alert" className="text-terracotta">
          {error}
        </p>
      )}
      {compact && (
        <Link
          href="/notifications"
          className="block text-center font-medium text-forest"
        >
          View all →
        </Link>
      )}
    </div>
  );
}
export function NotificationBell() {
  return (
    <details className="relative">
      <summary
        aria-label="Notifications"
        className="cursor-pointer list-none rounded-full border bg-paper px-4 py-2 text-sm"
      >
        Notifications
      </summary>
      <div className="absolute right-0 top-full z-40 mt-2 w-[min(360px,80vw)] rounded-2xl border bg-paper p-4 shadow-xl">
        <Notifications compact />
      </div>
    </details>
  );
}
