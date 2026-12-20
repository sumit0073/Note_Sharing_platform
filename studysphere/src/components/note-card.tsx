import Link from "next/link";
import { Dialog } from "@/components/dialog";
import { NoteActions } from "@/components/note-actions";
import { formatNumber } from "@/lib/utils";
import { RESOURCE_TYPE_LABELS, type ResourceType } from "@/lib/constants";

export type NoteCardData = {
  id: string;
  title: string;
  description: string;
  avgRating: number;
  ratingCount: number;
  downloads: number;
  resourceType: string;
  verifiedAt?: Date | string | null;
  tags?: string[];
  subject: { name: string; department: string; semester?: number | null };
  uploader?: { name: string; id?: string };
  uploaderId?: string;
  fileType?: string;
};

export function NoteCard({
  note,
  searchId,
  viewerId,
}: {
  note: NoteCardData;
  searchId?: string;
  viewerId?: string;
}) {
  const href = searchId
    ? `/notes/${note.id}?sid=${searchId}`
    : `/notes/${note.id}`;

  return (
    <article className="rounded-2xl border border-line bg-paper p-5 shadow-[0_1px_0_rgba(28,25,21,0.04)]">
      <div className="mb-3 flex items-center justify-between gap-3 text-xs uppercase tracking-wide text-muted">
        <span>
          {note.subject.name}
          {note.subject.semester ? ` · Sem ${note.subject.semester}` : ""}
        </span>
        <span>
          {RESOURCE_TYPE_LABELS[note.resourceType as ResourceType] ??
            note.resourceType}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Dialog
          label={note.title}
          trigger={
            <span className="text-left font-serif text-xl leading-snug hover:text-forest">
              {note.title}
            </span>
          }
        >
          <p className="text-sm text-muted">
            {note.subject.department} · {note.subject.name}
          </p>
          <p className="mt-3 whitespace-pre-wrap">{note.description}</p>
          <p className="my-3 text-sm">
            ★ {note.avgRating.toFixed(1)} · {note.ratingCount} ratings
          </p>
          {viewerId && (
            <NoteActions
              noteId={note.id}
              searchId={searchId}
              canRate={viewerId !== (note.uploaderId ?? note.uploader?.id)}
              isSignedIn={true}
              fileType={note.fileType}
            />
          )}
          <Link
            href={href}
            className="mt-4 inline-flex rounded-full bg-forest px-5 py-2 text-white"
          >
            Document details →
          </Link>{" "}
          <Link
            href={`/notes/${note.id}/read`}
            className="mt-3 inline-flex rounded-full border px-5 py-2 text-forest"
          >
            Read document
          </Link>
        </Dialog>
        <span
          className={
            note.verifiedAt
              ? "rounded-full bg-leaf px-2 py-1 text-xs font-medium text-forest-dark"
              : "rounded-full bg-amber-100 px-2 py-1 text-xs font-medium text-amber-900"
          }
        >
          {note.verifiedAt ? "Verified" : "Unverified"}
        </span>
      </div>
      <p className="mt-2 line-clamp-2 text-sm text-muted">{note.description}</p>
      <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-muted">
        <span>★ {note.avgRating.toFixed(1)}</span>
        <span>{note.ratingCount} ratings</span>
        <span>↓ {formatNumber(note.downloads)}</span>
        {note.uploader && <span>by {note.uploader.name}</span>}
      </div>
      {note.tags && note.tags.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {note.tags.slice(0, 4).map((tag) => (
            <span
              key={tag}
              className="rounded-full bg-leaf px-2 py-0.5 text-xs text-forest-dark"
            >
              {tag}
            </span>
          ))}
        </div>
      )}
    </article>
  );
}
