export type NotificationEntry = {
  id: string;
  title: string;
  body: string;
  category: string;
  href: string;
  date: string;
  read: boolean;
};
export type NotificationAction = "read" | "unread" | "remove" | "all";
type Snapshot = {
  entries: NotificationEntry[];
  loading: boolean;
  error: string;
  updating: boolean;
};
export const NOTIFICATION_PREVIEW_LIMIT = 5;
const FETCH_COOLDOWN = 15_000;

export function createNotificationStore(enabled: boolean, pendingSession = false, fetcher: typeof fetch = fetch, now = Date.now) {
  let snapshot: Snapshot = { entries: [], loading: enabled || pendingSession, error: "", updating: false };
  let lastLoaded: number | null = null;
  let inFlight: Promise<void> | null = null;
  const listeners = new Set<() => void>();
  function publish(update: Partial<Snapshot>) {
    snapshot = { ...snapshot, ...update };
    listeners.forEach((listener) => listener());
  }
  function load(force = false): Promise<void> {
    if (!enabled) return Promise.resolve();
    if (inFlight) return inFlight;
    if (!force && lastLoaded !== null && now() - lastLoaded < FETCH_COOLDOWN) return Promise.resolve();
    const request = (async () => {
      try {
        const response = await fetcher("/api/notifications", { cache: "no-store" });
        const data = await response.json();
        if (!response.ok || !Array.isArray(data.data)) throw Error();
        lastLoaded = now();
        publish({ entries: data.data, error: "", loading: false });
      } catch {
        lastLoaded = null;
        publish({ error: "Notifications could not be loaded.", loading: false });
      }
    })();
    inFlight = request;
    void request.finally(() => { if (inFlight === request) inFlight = null; });
    return request;
  }
  async function action(kind: NotificationAction, id?: string) {
    if (!enabled || snapshot.updating) return;
    publish({ updating: true, error: "" });
    try {
      await inFlight;
      const response = await fetcher("/api/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: kind, id }),
        keepalive: true,
      });
      if (!response.ok) throw Error();
      // Reflect confirmed mutations immediately in both surfaces.
      publish({ entries: kind === "remove"
        ? snapshot.entries.filter((entry) => entry.id !== id)
        : snapshot.entries.map((entry) => kind === "all" || entry.id === id
          ? { ...entry, read: kind !== "unread" }
          : entry) });
      // A concurrent refresh must complete before reading the confirmed server state.
      await inFlight;
      await load(true);
    } catch {
      publish({ error: "Could not update notification." });
    } finally {
      publish({ updating: false });
    }
  }
  return {
    getSnapshot: () => snapshot,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    load,
    action,
  };
}
