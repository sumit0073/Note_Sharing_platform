import { requireActivePageUser } from "@/lib/session";
import { prisma } from "@/lib/db";
import { ensureNoteFile } from "@/lib/note-files";
import { notFound } from "next/navigation";
import Link from "next/link";
import { DocumentActivityTracker } from "@/components/document-activity-tracker";
import { Reader } from "@/components/reader";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    page?: string;
    review?: string;
    suggestion?: string;
  }>;
}) {
  const { id } = await params;
  const user = await requireActivePageUser(`/notes/${id}/read`);
  const q = await searchParams;
  const note = await prisma.note.findFirst({
    where: { id, status: "PUBLISHED" },
    include: { subject: { select: { name: true } } },
  });
  if (!note) notFound();
  const file = await ensureNoteFile(note);
  const type = file.restored ? "pdf" : note.fileType;
  if (!file.available || type !== "pdf")
    return (
      <section className="mx-auto max-w-3xl p-8">
        {file.available && <DocumentActivityTracker userId={user.id} document={{ id, title: note.title, subject: note.subject.name, format: type }} />}
        <Link href={`/notes/${id}`} className="text-forest underline">
          Back to document
        </Link>
        <h1 className="mt-4 font-serif text-3xl">{note.title}</h1>
        <p className="mt-3">
          {!file.available
            ? "File currently unavailable."
            : "Inline reading is available for PDFs; use download for this format."}
        </p>
        {file.available && (
          <a
            href={`/api/notes/${id}/download`}
            className="mt-4 inline-block rounded-full bg-forest p-3 text-white"
          >
            Download {type.toUpperCase()}
          </a>
        )}
      </section>
    );
  return (
    <Reader
      id={id}
      viewerId={user.id}
      subject={note.subject.name}
      title={note.title}
      url={`/api/files/${file.relativePath}`}
      initialPage={Math.max(1, Math.min(10000, Math.trunc(Number(q.page)) || 1))}
      initialReview={q.review === "1"}
      initialSuggestion={q.suggestion}
    />
  );
}
