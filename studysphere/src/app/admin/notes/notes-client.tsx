"use client";

import { useState } from "react";
import Link from "next/link";

export type AdminNoteRow = {
  id: string;
  title: string;
  status: string;
  verifiedAt: string | null;
  revisionOfId: string | null;
  uploadPending: boolean;
  downloads: number;
  uploader: { name: string; email: string };
  _count: { reports: number };
};

export function AdminNotesClient({ initialNotes }: { initialNotes: AdminNoteRow[] }) {
  const [notes, setNotes] = useState(initialNotes);

  async function load() {
    const response = await fetch("/api/admin/notes");
    const data = await response.json();
    setNotes(data.data ?? []);
  }

  const [error, setError] = useState("");
  async function act(id: string, body: Record<string, string | boolean>) {
    setError("");
    const response = await fetch("/api/admin/notes", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...body }),
    });
    if (!response.ok) { setError((await response.json()).error ?? "Moderation failed"); return; }
    await load();
  }

  return (
    <section>
      <h1 className="font-serif text-3xl">Document verification & moderation</h1>
      {error && <p role="alert" className="mt-3 text-terracotta">{error}</p>}
      <div className="mt-4 overflow-x-auto rounded-2xl border border-line bg-paper">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line text-muted">
            <tr>
              <th className="p-3">Title</th>
              <th className="p-3">Uploader</th>
              <th className="p-3">Status</th>
              <th className="p-3">Reports</th>
              <th className="p-3"></th>
            </tr>
          </thead>
          <tbody>
            {notes.map((note) => (
              <tr key={note.id} className="border-b border-line/70">
                <td className="p-3"><Link className="text-forest underline" href={`/notes/${note.id}`}>{note.title}</Link>{note.revisionOfId && <p className="text-xs text-muted">Revision</p>}</td>
                <td className="p-3">{note.uploader.name}</td>
                <td className="p-3">{note.status}<p className="text-xs">{note.uploadPending ? "Uploading" : note.verifiedAt ? "Verified" : "Unverified"}</p></td>
                <td className="p-3">{note._count.reports}</td>
                <td className="p-3 space-x-2">
                  {note.status !== "REMOVED" && <button onClick={() => { if (window.confirm("Hide this document from readers?")) void act(note.id, { status: "REMOVED" }); }}>Remove</button>}
                  {!note.uploadPending && note.status !== "REMOVED" && !note.verifiedAt && (note.status === "PUBLISHED" || note.revisionOfId) && <button onClick={() => { if (window.confirm("Confirm you reviewed the actual document for accuracy and suitability?")) void act(note.id, { verify: true }); }}>Verify{note.revisionOfId ? " & publish" : ""}</button>}
                  {!note.uploadPending && !note.revisionOfId && note.status === "PENDING" && <button onClick={() => act(note.id, { status: "PUBLISHED" })}>Publish unverified</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
