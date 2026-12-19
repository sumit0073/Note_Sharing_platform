import { prisma } from "@/lib/db";
import { canReadNoteMetadata } from "@/lib/note-access";
import { BookmarkGrid } from "@/components/bookmark-grid";
import { Workspace } from "@/components/workspace";
import { requireActivePageUser } from "@/lib/session";
import { normalizeExternalResource } from "@/lib/search/external-source";
import { average } from "@/lib/utils";

export default async function LibraryPage() {
  const user = await requireActivePageUser("/library");

  const bookmarks = await prisma.bookmark.findMany({
    where: { userId: user.id },
    include: {
      note: {
        include: {
          subject: true,
          ratings: true,
          tags: { include: { tag: true } },
        },
      },
      external: true,
    },
    orderBy: { createdAt: "desc" },
  });

  const safeBookmarks = bookmarks
    .filter(
      (bookmark) =>
        !bookmark.note ||
        canReadNoteMetadata({
          status: bookmark.note.status,
          uploaderId: bookmark.note.uploaderId,
          viewerId: user.id,
          viewerRole: user.role,
        }),
    )
    .map((bookmark) => ({
      ...bookmark,
      external: bookmark.external
        ? normalizeExternalResource(bookmark.external)
        : null,
    }))
    .filter((bookmark) => bookmark.note || bookmark.external);

  return (
    <Workspace user={user} active="/library">
      <h1 className="font-serif text-4xl">My bookmarks</h1>
      <p className="mt-2 text-muted">
        Your saved notes and external resources.
      </p>
      <BookmarkGrid
        viewerId={user.id}
        initial={safeBookmarks.map((b) => ({
          id: b.id,
          date: b.createdAt?.toISOString() ?? "",
          note: b.note
            ? {
                id: b.note.id,
                title: b.note.title,
                description: b.note.description,
                avgRating: average(b.note.ratings.map((r) => r.rating)),
                ratingCount: b.note.ratings.length,
                downloads: b.note.downloads,
                resourceType: b.note.resourceType,
                verifiedAt: b.note.verifiedAt?.toISOString(),
                tags: b.note.tags.map((t) => t.tag.name),
                subject: b.note.subject,
                uploaderId: b.note.uploaderId,
                fileType: b.note.fileType,
              }
            : undefined,
          external: b.external
            ? {
                title: b.external.title,
                description: b.external.description,
                url: b.external.url,
                domain: b.external.domain,
                source: b.external.domain,
                sourceType: b.external.sourceType,
              }
            : undefined,
        }))}
      />
    </Workspace>
  );
}
