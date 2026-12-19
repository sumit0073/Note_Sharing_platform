import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireActivePageUser } from "@/lib/session";
import { Workspace } from "@/components/workspace";
import { NoteCard } from "@/components/note-card";
import { Dialog } from "@/components/dialog";
import { average } from "@/lib/utils";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  const user = await requireActivePageUser("/my-uploads");
  const { q, status } = await searchParams;
  const notes = await prisma.note.findMany({
    where: {
      uploaderId: user.id,
      ...(q
        ? { title: { contains: q.slice(0, 100), mode: "insensitive" } }
        : {}),
      ...(status === "verified"
        ? { status: "PUBLISHED", verifiedAt: { not: null } }
        : status === "pending"
          ? { status: "PENDING" }
          : status === "removed"
            ? { status: "REMOVED" }
            : {}),
    },
    include: {
      subject: true,
      ratings: true,
      tags: { include: { tag: true } },
      _count: {
        select: { bookmarks: true, suggestions: true, revisions: true },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  const counts = await prisma.note.groupBy({
    by: ["status"],
    where: { uploaderId: user.id },
    _count: true,
  });
  return (
    <Workspace user={user} active="/my-uploads">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-4xl">My uploads</h1>
          <p className="text-muted">Manage your academic contributions.</p>
        </div>
        <Link
          href="/upload"
          className="rounded-full bg-forest px-5 py-2 text-white"
        >
          + Upload document
        </Link>
      </div>
      <div className="mt-5 flex flex-wrap gap-6 rounded-2xl border bg-paper p-5">
        {counts.map((c) => (
          <div key={c.status}>
            <p className="font-serif text-3xl">{c._count}</p>
            <p className="text-sm text-muted">{c.status.toLowerCase()}</p>
          </div>
        ))}
      </div>
      <form className="my-5 flex flex-wrap gap-2">
        <input
          name="q"
          defaultValue={q}
          placeholder="Search uploads"
          className="min-w-0 flex-1 rounded-xl border bg-paper p-2"
        />
        <select
          name="status"
          defaultValue={status ?? ""}
          className="rounded-xl border bg-paper p-2"
        >
          <option value="">All</option>
          <option value="verified">Verified</option>
          <option value="pending">Pending</option>
          <option value="removed">Removed</option>
        </select>
        <button className="rounded-full border bg-paper px-4">Filter</button>
      </form>
      <div className="grid gap-3 md:grid-cols-2">
        {notes.map((n) => (
          <div key={n.id} className="rounded-2xl border bg-paper">
            <NoteCard
              note={{
                ...n,
                avgRating: average(n.ratings.map((r) => r.rating)),
                ratingCount: n.ratings.length,
                tags: n.tags.map((t) => t.tag.name),
              }}
            />
            <div className="p-4">
              <p className="text-sm text-muted">
                {n.uploadPending
                  ? "Uploading"
                  : n.status === "REMOVED"
                    ? "Removed"
                    : n.verifiedAt
                      ? "Verified"
                      : n.status === "PENDING"
                        ? "In review"
                        : "Published · unverified"}{" "}
                · {n._count.suggestions} suggestions
              </p>
              <Dialog
                label="Manage document"
                trigger={
                  <span className="mt-2 text-forest underline">
                    Manage document →
                  </span>
                }
              >
                <h3 className="font-serif text-2xl">{n.title}</h3>
                <div className="my-4 grid grid-cols-2 gap-3">
                  {[
                    ["Downloads", n.downloads],
                    ["Bookmarks", n._count.bookmarks],
                    ["Ratings", n.ratings.length],
                    ["Revisions", n._count.revisions],
                  ].map(([k, v]) => (
                    <div className="rounded-xl bg-parchment p-3" key={k}>
                      <p className="font-serif text-xl">{v}</p>
                      <p className="text-sm">{k}</p>
                    </div>
                  ))}
                </div>
                {n.status === "PUBLISHED" && (
                  <>
                    <Link
                      className="block py-2 text-forest underline"
                      href={`/notes/${n.id}/read?review=1`}
                    >
                      Review suggestions
                    </Link>
                    <Link
                      className="block py-2 text-forest underline"
                      href={`/notes/${n.id}`}
                    >
                      Document and versions
                    </Link>
                    {user.role !== "STUDENT" && (
                      <Link
                        className="block py-2 text-forest underline"
                        href={`/upload?revisionOf=${n.id}`}
                      >
                        Submit improved version
                      </Link>
                    )}
                    <Link
                      className="block py-2 text-forest underline"
                      href="/support"
                    >
                      Request document change or removal
                    </Link>
                  </>
                )}
              </Dialog>
            </div>
          </div>
        ))}
        {!notes.length && <p className="text-muted">No matching uploads.</p>}
      </div>
    </Workspace>
  );
}
