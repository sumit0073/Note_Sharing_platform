import { requireModeratorUser } from "@/lib/session";
import Link from "next/link";
import { canSubmitRevision } from "@/lib/permissions";
import { verifyStoredObject } from "@/lib/storage";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { NoteActions } from "@/components/note-actions";
import { DocumentActivityTracker } from "@/components/document-activity-tracker";
import { canReadNoteMetadata } from "@/lib/note-access";
import { ensureNoteFile } from "@/lib/note-files";
import { average, formatBytes, timeAgo } from "@/lib/utils";

export default async function NotePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const searchId = Array.isArray(sp.sid) ? sp.sid[0] : sp.sid;
  const session = await auth();

  const note = await prisma.note.findUnique({
    where: { id },
    include: {
      subject: true,
      uploader: { select: { id: true, name: true } },
      tags: { include: { tag: true } },
      ratings: true,
      revisions: {
        where: { status: "PUBLISHED", verifiedAt: { not: null } },
        select: { id: true, title: true },
        orderBy: { createdAt: "desc" },
      },
    },
  });
  // Only the administrator exception needs a live role/status check.
  const adminGate =
    note?.status === "PENDING" &&
    session?.user?.id &&
    session.user.id !== note.uploaderId
      ? await requireModeratorUser()
      : null;

  if (
    !note ||
    !canReadNoteMetadata({
      status: note.status,
      uploaderId: note.uploaderId,
      viewerId: session?.user?.id,
      viewerRole: adminGate?.ok ? adminGate.user.role : undefined,
    })
  ) {
    notFound();
  }

  const avgRating = average(note.ratings.map((r) => r.rating));
  const reviewingRevision =
    note.status === "PENDING" &&
    Boolean(note.revisionOfId) &&
    !note.uploadPending &&
    Boolean(
      session?.user && (session.user.id === note.uploaderId || adminGate?.ok),
    );
  const ensured =
    session?.user && note.status === "PUBLISHED"
      ? await ensureNoteFile(note)
      : null;
  const pendingAvailable = reviewingRevision
    ? Boolean(await verifyStoredObject(note.fileUrl))
    : false;
  const fileUrl = ensured?.relativePath ?? note.fileUrl;
  const previewUrl = `/api/files/${fileUrl}`;
  const fileAvailable = Boolean(ensured?.available) || pendingAvailable;
  const downloadFormat = ensured?.restored ? "pdf" : note.fileType;

  return (
    <section className="mx-auto grid max-w-6xl gap-8 px-4 py-10 lg:grid-cols-[1.4fr_0.8fr]">
      {session?.user?.id && note.status === "PUBLISHED" && <DocumentActivityTracker userId={session.user.id} document={{ id: note.id, title: note.title, subject: note.subject.name, format: downloadFormat }} />}
      <div>
        <p className="text-sm text-muted">
          {note.subject.department} · {note.subject.name}
          {note.unit ? ` · Unit ${note.unit}` : ""}
        </p>
        <h1 className="mt-2 font-serif text-4xl">{note.title}</h1>
        <p
          className={
            note.verifiedAt
              ? "mt-3 inline-block rounded-full bg-leaf px-3 py-1 text-sm text-forest-dark"
              : "mt-3 inline-block rounded-full bg-amber-100 px-3 py-1 text-sm text-amber-900"
          }
        >
          {note.verifiedAt
            ? "Verified"
            : note.revisionOfId && note.status === "PENDING"
              ? "Revision awaiting verification"
              : "Unverified"}
        </p>
        {!note.verifiedAt && note.status === "PUBLISHED" && (
          <p className="mt-2 text-sm text-muted">
            This document has not yet been checked by a moderator.
          </p>
        )}
        {note.revisionOfId && (
          <p className="mt-2 text-sm">
            <Link
              className="text-forest underline"
              href={`/notes/${note.revisionOfId}`}
            >
              Original document
            </Link>
          </p>
        )}
        {note.revisions?.length > 0 && (
          <div className="mt-3 rounded-xl border border-line p-3">
            <p className="font-medium">Verified revisions</p>
            {note.revisions.map((revision) => (
              <Link
                key={revision.id}
                href={`/notes/${revision.id}`}
                className="block text-forest underline text-sm"
              >
                {revision.title}
              </Link>
            ))}
          </div>
        )}
        {note.status === "PUBLISHED" &&
          session?.user &&
          canSubmitRevision(session.user.role) && (
            <Link
              href={`/upload?revisionOf=${note.id}`}
              className="mt-3 inline-block rounded-full border border-line px-3 py-2 text-sm"
            >
              Submit revision
            </Link>
          )}
        <p className="mt-4 text-muted">{note.description}</p>
        <div className="mt-4 flex flex-wrap gap-3 text-sm text-muted">
          <span>
            ★ {avgRating.toFixed(1)} · {note.ratings.length} ratings
          </span>
          <span>↓ {note.downloads} downloads</span>
          <span>{formatBytes(note.fileSize)}</span>
          <span>
            Uploaded {timeAgo(note.createdAt)} by {note.uploader.name}
          </span>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {note.tags.map((entry) => (
            <span
              key={entry.tagId}
              className="rounded-full bg-leaf px-2 py-0.5 text-xs"
            >
              {entry.tag.name}
            </span>
          ))}
        </div>
        <div className="mt-8 overflow-hidden rounded-2xl border border-line bg-paper">
          {!session?.user ? (
            <div className="p-8 text-sm text-muted">
              Sign in to preview this file.{" "}
              <a
                href={`/login?next=/notes/${note.id}`}
                className="text-forest underline"
              >
                Log in
              </a>
            </div>
          ) : !fileAvailable ? (
            <div className="p-8 text-sm text-muted">
              This file is currently unavailable. Please try again later.
            </div>
          ) : downloadFormat === "pdf" ? (
            <iframe
              title="PDF preview"
              src={previewUrl}
              className="h-[70vh] w-full"
            />
          ) : (
            <div className="p-8 text-sm text-muted">
              Preview is available for PDFs. Download the{" "}
              {downloadFormat.toUpperCase()} file to view it.{" "}
              {["doc", "ppt"].includes(downloadFormat)
                ? "Legacy Office files keep their original bytes; verification status appears in the downloaded filename."
                : "The downloaded copy includes StudySphere’s verification status."}
            </div>
          )}
        </div>
      </div>
      <aside className="space-y-4">
        {note.status === "PUBLISHED" && (
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/notes/${note.id}/read`}
              className="rounded-full bg-forest px-4 py-2 text-white"
            >
              Read document
            </Link>
            <Link
              href={`/notes/${note.id}/read?review=1`}
              className="rounded-full border px-4 py-2 text-forest"
            >
              Review mode
            </Link>
          </div>
        )}
        {reviewingRevision
          ? fileAvailable && (
              <Link
                href={`/api/notes/${note.id}/download`}
                className="rounded-full bg-forest px-4 py-2 text-white"
              >
                Download {downloadFormat.toUpperCase()} for review
              </Link>
            )
          : note.status === "PUBLISHED" && (
              <NoteActions
                noteId={note.id}
                searchId={searchId}
                isSignedIn={Boolean(session?.user)}
                fileAvailable={fileAvailable}
                fileType={downloadFormat}
                canRate={Boolean(
                  session?.user && session.user.id !== note.uploaderId,
                )}
              />
            )}
      </aside>
    </section>
  );
}
