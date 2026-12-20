import Link from "next/link";
import { prisma } from "@/lib/db";
import { NoteCard } from "@/components/note-card";
import { Workspace } from "@/components/workspace";
import { average } from "@/lib/utils";
import type { ActiveUser } from "@/lib/session";
import { dashboardForRole } from "@/lib/permissions";
export async function WorkspaceDashboard({ user }: { user: ActiveUser }) {
  const [recent, uploads, verified, bookmarks, downloads, suggestions] =
    await Promise.all([
      prisma.note.findMany({
        where: { uploaderId: user.id, status: { not: "REMOVED" } },
        include: {
          subject: true,
          ratings: true,
          tags: { include: { tag: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 6,
      }),
      prisma.note.count({
        where: { uploaderId: user.id, status: { not: "REMOVED" } },
      }),
      prisma.note.count({
        where: {
          uploaderId: user.id,
          status: "PUBLISHED",
          verifiedAt: { not: null },
        },
      }),
      prisma.bookmark.count({ where: { userId: user.id } }),
      prisma.note.aggregate({
        where: { uploaderId: user.id, status: "PUBLISHED" },
        _sum: { downloads: true },
      }),
      prisma.suggestion.count({
        where: { userId: user.id, status: { not: "WITHDRAWN" } },
      }),
    ]);
  return (
    <Workspace user={user} active={dashboardForRole(user.role)}>
      <div className="rounded-3xl bg-forest p-6 text-white sm:p-8">
        <p className="text-sm opacity-80">
          {user.role === "TEACHER" ? "Teacher workspace" : "Student workspace"}
        </p>
        <h1 className="mt-2 font-serif text-4xl">
          Welcome back, {user.name?.split(" ")[0]}
        </h1>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link
            href="/explore"
            className="rounded-full bg-paper px-5 py-2.5 font-medium text-forest-dark"
          >
            Explore documents
          </Link>
          <Link
            href="/upload"
            className="rounded-full border border-white/60 px-5 py-2.5"
          >
            Upload document
          </Link>
        </div>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[
          ["My uploads", uploads],
          ["Verified documents", verified],
          ["Bookmarks", bookmarks],
          ["Downloads", downloads._sum.downloads ?? 0],
        ].map(([name, value]) => (
          <div key={name} className="rounded-2xl border bg-paper p-5">
            <p className="font-serif text-3xl">{value}</p>
            <p className="text-sm text-muted">{name}</p>
          </div>
        ))}
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-2xl">Recent contributions</h2>
        <Link className="text-forest underline" href="/my-uploads">
          View all uploads
        </Link>
      </div>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        {recent.map((n) => (
          <NoteCard
            key={n.id}
            note={{
              ...n,
              avgRating: average(n.ratings.map((r) => r.rating)),
              ratingCount: n.ratings.length,
              tags: n.tags.map((t) => t.tag.name),
            }}
          />
        ))}
        {!recent.length && (
          <p className="rounded-2xl border bg-paper p-5 text-muted">
            No uploads yet.{" "}
            <Link className="text-forest underline" href="/upload">
              Share your first document.
            </Link>
          </p>
        )}
      </div>
      <Link
        href="/my-suggestions"
        className="mt-5 flex items-center justify-between rounded-2xl border bg-paper p-5"
      >
        <span>
          <span className="block font-serif text-xl">My suggestions</span>
          <span className="text-muted text-sm">
            Track your document improvements and replies
          </span>
        </span>
        <span className="font-serif text-2xl">{suggestions} →</span>
      </Link>
    </Workspace>
  );
}
