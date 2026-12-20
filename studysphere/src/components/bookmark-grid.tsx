"use client";
import { useState } from "react";
import Link from "next/link";
import { NoteCard, type NoteCardData } from "@/components/note-card";
import { WebCard, type WebCardData } from "@/components/web-card";
type Item = {
  id: string;
  date: string;
  note?: NoteCardData;
  external?: WebCardData;
};
export function BookmarkGrid({
  initial,
  viewerId,
}: {
  initial: Item[];
  viewerId: string;
}) {
  const [items, setItems] = useState(initial),
    [q, setQ] = useState(""),
    [semester, setSemester] = useState(""),
    [subject, setSubject] = useState(""),
    [type, setType] = useState(""),
    [sort, setSort] = useState("new"),
    [selected, setSelected] = useState<string[]>([]),
    [undo, setUndo] = useState<Item[]>([]),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const title = (i: Item) => i.note?.title ?? i.external?.title ?? "";
  const shown = items
    .filter(
      (i) =>
        title(i).toLowerCase().includes(q.toLowerCase()) &&
        (!semester || String(i.note?.subject.semester) === semester) &&
        (!subject || i.note?.subject.name === subject) &&
        (!type ||
          i.note?.resourceType === type ||
          (type === "EXTERNAL" && i.external)),
    )
    .sort((a, b) =>
      sort === "name"
        ? title(a).localeCompare(title(b))
        : sort === "rated"
          ? (b.note?.avgRating ?? 0) - (a.note?.avgRating ?? 0)
          : sort === "old"
            ? a.date.localeCompare(b.date)
            : b.date.localeCompare(a.date),
    );
  async function remove(ids: string[]) {
    setBusy(true);
    setError("");
    const removed: Item[] = [];
    for (const id of ids) {
      try {
        const r = await fetch("/api/bookmarks?id=" + encodeURIComponent(id), {
          method: "DELETE",
        });
        if (r.ok) {
          const item = items.find((i) => i.id === id);
          if (item) removed.push(item);
        } else setError("Some bookmarks could not be removed.");
      } catch {
        setError("Some bookmarks could not be removed.");
      }
    }
    setItems((old) => old.filter((i) => !removed.some((r) => r.id === i.id)));
    setSelected([]);
    setUndo(removed);
    setBusy(false);
  }
  async function restore() {
    setBusy(true);
    const restored: Item[] = [];
    for (const i of undo) {
      try {
        const r = await fetch("/api/bookmarks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            i.note
              ? { type: "NOTE", noteId: i.note.id }
              : { type: "EXTERNAL", external: i.external },
          ),
        });
        const d = await r.json();
        if (!r.ok) throw Error();
        restored.push({
          ...i,
          id: d.data.id,
          date: d.data.createdAt ?? i.date,
        });
      } catch {
        setError("Some bookmarks could not be restored.");
      }
    }
    setItems((old) => [...old, ...restored]);
    setUndo([]);
    setBusy(false);
  }
  return (
    <>
      <div className="my-5 flex flex-wrap gap-2">
        <input
          aria-label="Search bookmarks"
          placeholder="Search saved documents"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="min-w-[180px] flex-1 rounded-xl border bg-paper p-2"
        />
        <select
          aria-label="Semester"
          value={semester}
          onChange={(e) => setSemester(e.target.value)}
          className="rounded-xl border bg-paper p-2"
        >
          <option value="">All semesters</option>
          {Array.from({ length: 8 }, (_, i) => (
            <option key={i} value={i + 1}>
              Semester {i + 1}
            </option>
          ))}
        </select>
        <select
          aria-label="Subject"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          className="rounded-xl border bg-paper p-2"
        >
          <option value="">All subjects</option>
          {[
            ...new Set(
              initial.flatMap((i) => (i.note ? [i.note.subject.name] : [])),
            ),
          ]
            .sort()
            .map((s) => (
              <option key={s}>{s}</option>
            ))}
        </select>
        <select
          aria-label="Type"
          value={type}
          onChange={(e) => setType(e.target.value)}
          className="rounded-xl border bg-paper p-2"
        >
          <option value="">All types</option>
          {[
            ...new Set(initial.map((i) => i.note?.resourceType ?? "EXTERNAL")),
          ].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <select
          aria-label="Sort"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          className="rounded-xl border bg-paper p-2"
        >
          <option value="new">Recently saved</option>
          <option value="old">Oldest saved</option>
          <option value="rated">Highest rated</option>
          <option value="name">Alphabetical</option>
        </select>
      </div>
      <button
        disabled={!selected.length || busy}
        onClick={() => void remove(selected)}
        className="mb-3 rounded-full border px-3 py-1.5 text-sm disabled:opacity-40"
      >
        Remove selected ({selected.length})
      </button>
      <div className="grid gap-3 md:grid-cols-2">
        {shown.map((i) => (
          <div key={i.id} className="rounded-2xl border bg-paper">
            <div className="flex items-center justify-between px-4 pt-3">
              <label className="text-sm text-muted">
                <input
                  type="checkbox"
                  checked={selected.includes(i.id)}
                  onChange={(e) =>
                    setSelected((old) =>
                      e.target.checked
                        ? [...old, i.id]
                        : old.filter((x) => x !== i.id),
                    )
                  }
                />{" "}
                Select
              </label>
              <button
                title="Remove bookmark"
                aria-label={"Remove bookmark: " + title(i)}
                disabled={busy}
                className="text-forest"
                onClick={() => void remove([i.id])}
              >
                Saved ✓
              </button>
            </div>
            {i.note ? (
              <NoteCard note={i.note} viewerId={viewerId} />
            ) : i.external ? (
              <WebCard resource={i.external} />
            ) : null}
            <p className="px-4 pb-3 text-xs text-muted">
              {i.date
                ? `Saved ${new Date(i.date).toLocaleDateString()}`
                : "Saved"}
            </p>
          </div>
        ))}
      </div>
      {!shown.length && (
        <div className="rounded-2xl border bg-paper p-8 text-center">
          <p>
            {items.length ? "No matching bookmarks." : "Nothing saved yet."}
          </p>
          <Link
            className="mt-3 inline-block text-forest underline"
            href="/explore"
          >
            Explore documents
          </Link>
        </div>
      )}
      {undo.length > 0 && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-30 flex items-center gap-3 rounded-xl border bg-paper p-4 shadow-xl"
        >
          {undo.length} bookmark(s) removed{" "}
          <button
            disabled={busy}
            onClick={() => void restore()}
            className="font-semibold text-forest underline"
          >
            Undo
          </button>
          <button aria-label="Dismiss" onClick={() => setUndo([])}>
            ×
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="text-terracotta">
          {error}
        </p>
      )}
    </>
  );
}
