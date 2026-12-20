"use client";
import Link from "next/link";
import { useState, useEffect, useCallback } from "react";
export type Rect = { x: number; y: number; w: number; h: number };
export type Suggestion = {
  id: string;
  noteId: string;
  page: number;
  anchor: Rect[];
  quote: string;
  kind: string;
  body: string;
  status: string;
  feedback: string | null;
  createdAt: string;
  owned: boolean;
  voted: boolean;
  note: { id: string; title: string };
  user: { name: string; role: string };
  replies: { id: string; body: string; user: { name: string; role: string } }[];
  _count: { votes: number; replies: number };
};
export function useSuggestions(query: string) {
  const [items, setItems] = useState<Suggestion[]>([]),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/suggestions?" + query);
      const d = await r.json();
      if (!r.ok) throw Error(d.error);
      setItems(d.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load suggestions");
    } finally {
      setLoading(false);
    }
  }, [query]);
  useEffect(() => {
    const timer = setTimeout(() => void load(), 0);
    return () => clearTimeout(timer);
  }, [load]);
  const action = async (data: Record<string, unknown>) => {
    setError("");
    try {
      const r = await fetch("/api/suggestions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const d = await r.json();
      if (!r.ok) throw Error(d.error);
      await load();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action failed");
      return false;
    }
  };
  return { items, loading, error, action, load };
}
export function SuggestionList({
  items,
  action,
  onJump,
  moderation = false,
}: {
  items: Suggestion[];
  action: (a: Record<string, unknown>) => Promise<boolean>;
  onJump?: (s: Suggestion) => void;
  moderation?: boolean;
}) {
  const [draft, setDraft] = useState<Record<string, string>>({}),
    [expanded, setExpanded] = useState<string | null>(null),
    [busy, setBusy] = useState(false);
  async function send(a: Record<string, unknown>) {
    setBusy(true);
    const ok = await action(a);
    setBusy(false);
    return ok;
  }
  return (
    <div className="space-y-3">
      {items.map((s) => (
        <article
          key={s.id}
          id={"suggestion-" + s.id}
          className="rounded-xl border bg-paper p-4"
        >
          <div className="flex flex-wrap justify-between gap-1">
            <p className="text-sm font-medium">
              {s.user.name} ·{" "}
              {s.user.role === "TEACHER"
                ? "Verified teacher"
                : s.user.role.replaceAll("_", " ").toLowerCase()}
            </p>
            <span className="rounded-full bg-leaf px-2 py-0.5 text-xs text-forest">
              {s.status.replaceAll("_", " ").toLowerCase()}
            </span>
          </div>
          <p className="mt-2 text-sm text-muted">
            {s.note.title} · Page {s.page} · {s.kind.toLowerCase()}
          </p>
          {s.quote && (
            <blockquote className="mt-2 border-l-2 border-gold bg-parchment p-2 text-sm">
              {s.quote}
            </blockquote>
          )}
          <p className="mt-3 whitespace-pre-wrap">{s.body}</p>
          {s.feedback && (
            <p className="mt-2 text-sm text-muted">
              Moderator feedback: {s.feedback}
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-3 text-sm">
            <button
              disabled={
                busy || s.owned || ["REJECTED", "WITHDRAWN"].includes(s.status)
              }
              onClick={() =>
                void send({ action: "vote", id: s.id, enabled: !s.voted })
              }
              className={s.voted ? "font-bold text-forest" : "text-muted"}
            >
              ↑ {s._count.votes} agreements
            </button>
            <button
              onClick={() => setExpanded(expanded === s.id ? null : s.id)}
            >
              {s._count.replies} replies
            </button>
            {onJump ? (
              <button
                className="text-forest underline"
                onClick={() => onJump(s)}
              >
                Jump to highlight
              </button>
            ) : (
              <Link
                className="text-forest underline"
                href={`/notes/${s.noteId}/read?review=1&page=${s.page}&suggestion=${s.id}`}
              >
                Open in reader
              </Link>
            )}
          </div>
          {expanded === s.id && (
            <div className="mt-3 space-y-2 border-t pt-3">
              {s.replies.map((r) => (
                <div key={r.id} className="rounded-lg bg-parchment p-2 text-sm">
                  <strong>
                    {r.user.name} · {r.user.role.toLowerCase()}
                  </strong>
                  <p className="whitespace-pre-wrap">{r.body}</p>
                </div>
              ))}
              <textarea
                aria-label="Reply or edit"
                maxLength={1000}
                value={draft[s.id] ?? ""}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, [s.id]: e.target.value }))
                }
                placeholder="Write a reply..."
                className="w-full rounded-lg border bg-paper p-2"
              />
              <button
                disabled={
                  busy ||
                  !draft[s.id]?.trim() ||
                  ["REJECTED", "WITHDRAWN"].includes(s.status)
                }
                onClick={async () => {
                  if (
                    await send({ action: "reply", id: s.id, body: draft[s.id] })
                  )
                    setDraft((d) => ({ ...d, [s.id]: "" }));
                }}
                className="rounded-full bg-forest px-3 py-1.5 text-sm text-white disabled:opacity-40"
              >
                Reply
              </button>
              {s.owned && s.status === "SUBMITTED" && (
                <button
                  disabled={busy || !draft[s.id]?.trim()}
                  onClick={() =>
                    void send({ action: "edit", id: s.id, body: draft[s.id] })
                  }
                  className="ml-2 text-sm underline"
                >
                  Replace suggestion with text above
                </button>
              )}
            </div>
          )}
          {s.owned && s.status === "SUBMITTED" && (
            <button
              disabled={busy}
              className="mt-3 text-sm text-terracotta underline"
              onClick={() => {
                if (confirm("Withdraw this suggestion?"))
                  void send({ action: "withdraw", id: s.id });
              }}
            >
              Withdraw
            </button>
          )}
          {moderation && (
            <div className="mt-3 border-t pt-3">
              <textarea
                placeholder="Decision feedback"
                value={draft[s.id] ?? ""}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, [s.id]: e.target.value }))
                }
                className="w-full rounded-lg border p-2"
              />
              {(s.status === "ACCEPTED"
                ? ["RESOLVED"]
                : ["IN_REVIEW", "ACCEPTED", "REJECTED"]
              ).map((status) => (
                <button
                  key={status}
                  disabled={busy}
                  className="mr-2 rounded-full border px-3 py-1 text-sm"
                  onClick={() =>
                    void send({
                      action: "review",
                      id: s.id,
                      status,
                      feedback: draft[s.id] ?? "",
                    })
                  }
                >
                  {status}
                </button>
              ))}
            </div>
          )}
        </article>
      ))}
      {!items.length && (
        <p className="p-5 text-muted">No suggestions here yet.</p>
      )}
    </div>
  );
}
export function MySuggestions() {
  const { items, action, error, loading } = useSuggestions("mine=1");
  const [status, setStatus] = useState("All"),
    [q, setQ] = useState("");
  return (
    <>
      <div className="my-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {["SUBMITTED", "IN_REVIEW", "ACCEPTED", "RESOLVED"].map((s) => (
          <div key={s} className="rounded-xl border bg-paper p-4">
            <p className="font-serif text-2xl">
              {items.filter((i) => i.status === s).length}
            </p>
            <p className="text-sm text-muted">
              {s.replaceAll("_", " ").toLowerCase()}
            </p>
          </div>
        ))}
      </div>
      <div className="my-4 flex gap-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search suggestions"
          className="min-w-0 flex-1 rounded-xl border bg-paper p-2"
        />
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-xl border bg-paper p-2"
        >
          {[
            "All",
            "SUBMITTED",
            "IN_REVIEW",
            "ACCEPTED",
            "REJECTED",
            "RESOLVED",
            "WITHDRAWN",
          ].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>
      {error && (
        <p role="alert" className="text-terracotta">
          {error}
        </p>
      )}
      {loading ? (
        <p>Loading…</p>
      ) : (
        <SuggestionList
          items={items.filter(
            (s) =>
              (status === "All" || s.status === status) &&
              (s.note.title + " " + s.body)
                .toLowerCase()
                .includes(q.toLowerCase()),
          )}
          action={action}
        />
      )}
    </>
  );
}
