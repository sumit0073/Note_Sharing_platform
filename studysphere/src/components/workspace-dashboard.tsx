import { prisma } from "@/lib/db";
import { Workspace } from "@/components/workspace";
import { DashboardOverview } from "@/components/dashboard-overview";
import { average } from "@/lib/utils";
import type { ActiveUser } from "@/lib/session";
import { dashboardForRole } from "@/lib/permissions";

export async function WorkspaceDashboard({ user }: { user: ActiveUser }) {
  const [profile, uploads, verified, bookmarks, downloads, suggestions, corrections] =
    await Promise.all([
      prisma.user.findUnique({ where: { id: user.id }, select: { department: true, semester: true } }),
      prisma.note.count({ where: { uploaderId: user.id, status: { not: "REMOVED" } } }),
      prisma.note.count({ where: { uploaderId: user.id, status: "PUBLISHED", verifiedAt: { not: null } } }),
      prisma.bookmark.count({ where: { userId: user.id } }),
      prisma.note.aggregate({ where: { uploaderId: user.id, status: "PUBLISHED" }, _sum: { downloads: true } }),
      prisma.suggestion.count({ where: { userId: user.id, status: { not: "WITHDRAWN" } } }),
      user.role === "TEACHER" ? prisma.suggestion.findMany({
        where: { note: { uploaderId: user.id, status: "PUBLISHED" }, status: { in: ["SUBMITTED", "IN_REVIEW", "ACCEPTED"] } },
        select: { id: true, noteId: true, page: true, body: true, status: true, note: { select: { title: true } } },
        orderBy: { createdAt: "desc" },
        take: 4,
      }) : Promise.resolve([]),
    ]);
  const select = {
    id: true, title: true, description: true, resourceType: true, fileType: true,
    verifiedAt: true, downloads: true, uploaderId: true,
    subject: { select: { name: true, department: true, semester: true } },
    uploader: { select: { name: true } },
    ratings: { select: { rating: true } },
  } as const;
  const common = { status: "PUBLISHED", uploaderId: { not: user.id } } as const;
  const orderBy = [{ verifiedAt: { sort: "desc" as const, nulls: "last" as const } }, { downloads: "desc" as const }, { createdAt: "desc" as const }];
  const relevant = profile?.department || profile?.semester ? await prisma.note.findMany({
    where: { ...common, subject: { ...(profile.department ? { department: profile.department } : {}), ...(profile.semester ? { semester: profile.semester } : {}) } },
    select, orderBy, take: 4,
  }) : [];
  const other = relevant.length < 4 ? await prisma.note.findMany({
    where: { ...common, id: { notIn: relevant.map((n) => n.id) } },
    select, orderBy, take: 4 - relevant.length,
  }) : [];
  const recommendations = [...relevant, ...other].map(({ ratings, ...note }) => ({
    ...note,
    avgRating: average(ratings.map((r) => r.rating)),
    ratingCount: ratings.length,
  }));
  return (
    <Workspace user={user} active={dashboardForRole(user.role)}>
      <DashboardOverview user={user}
        stats={{ uploads, verified, bookmarks, downloads: downloads._sum.downloads ?? 0, suggestions }}
        recommendations={recommendations}
        corrections={corrections.map(({ note, ...item }) => ({ ...item, title: note.title }))}
      />
    </Workspace>
  );
}
