import { describe, expect, it, vi } from "vitest";
import { createNotificationStore, NOTIFICATION_PREVIEW_LIMIT, type NotificationEntry } from "@/lib/notification-store";
const entry: NotificationEntry = { id: "one", title: "Document verified", body: "Compiler Design", category: "Documents", href: "/my-uploads", date: "2026-12-20T00:00:00Z", read: false };
const response = (entries: NotificationEntry[]) => new Response(JSON.stringify({ data: entries }), { status: 200 });

describe("shared notification preview and page", () => {
  it("limits quick notifications to five and never queries for guests", async () => {
    const fetcher = vi.fn<typeof fetch>();
    const guest = createNotificationStore(false, false, fetcher);
    await guest.load();
    await guest.action("all");
    expect(fetcher).not.toHaveBeenCalled();
    expect(NOTIFICATION_PREVIEW_LIMIT).toBe(5);
  });
  it("deduplicates simultaneous loads, caches briefly, and refreshes on demand", async () => {
    let time = 0;
    const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => response([entry]));
    const store = createNotificationStore(true, false, fetcher, () => time);
    const first = store.load();
    expect(store.load()).toBe(first);
    await first;
    expect(store.getSnapshot().entries).toEqual([entry]);
    expect(fetcher).toHaveBeenCalledTimes(1);
    await store.load();
    expect(fetcher).toHaveBeenCalledTimes(1);
    time += 15_001;
    await store.load();
    expect(fetcher).toHaveBeenCalledTimes(2);
    await store.load(true);
    expect(fetcher).toHaveBeenCalledTimes(3);
  });
  it("shares confirmed mutations and keeps read and remove actions functional", async () => {
    let rows = [entry];
    const fetcher = vi.fn<typeof fetch>().mockImplementation(async (_url, init) => {
      if (init?.method === "POST") {
        const { action, id } = JSON.parse(String(init.body));
        rows = action === "remove" ? rows.filter(e => e.id !== id) : rows.map(e => ({ ...e, read: action !== "unread" }));
        return new Response("{}", { status: 200 });
      }
      return response(rows);
    });
    const store = createNotificationStore(true, false, fetcher);
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);
    await store.load();
    await store.action("read", entry.id);
    expect(store.getSnapshot().entries[0].read).toBe(true);
    await store.action("unread", entry.id);
    expect(store.getSnapshot().entries[0].read).toBe(false);
    await store.action("all");
    expect(store.getSnapshot().entries[0].read).toBe(true);
    await store.action("remove", entry.id);
    expect(store.getSnapshot().entries).toEqual([]);
    expect(listener).toHaveBeenCalled();
    unsubscribe();
  });
  it("does not share notification data between session stores and exposes errors", async () => {
    const fetcher = vi.fn<typeof fetch>().mockImplementationOnce(async () => response([entry])).mockRejectedValueOnce(new Error("offline"));
    const first = createNotificationStore(true, false, fetcher);
    const second = createNotificationStore(true, false, fetcher);
    await first.load();
    expect(second.getSnapshot().entries).toEqual([]);
    await second.load();
    expect(second.getSnapshot().error).toBe("Notifications could not be loaded.");
    expect(first.getSnapshot().error).toBe("");
    expect(first.getSnapshot().entries).toEqual([entry]);
  });
});
