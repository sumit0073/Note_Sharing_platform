import { prisma } from "@/lib/db";
import { requireActiveUser } from "@/lib/session";
import { jsonOk, jsonError } from "@/lib/http";
import { z } from "zod";
async function events(userId: string) {
  const since = new Date(Date.now() - 30 * 86400000);
  const [notes, suggestions, apps, replies, marks] = await Promise.all([
    prisma.note.findMany({
      where: { uploaderId: userId, updatedAt: { gte: since } },
      select: {
        id: true,
        title: true,
        status: true,
        verifiedAt: true,
        updatedAt: true,
      },
      take: 50,
      orderBy: { updatedAt: "desc" },
    }),
    prisma.suggestion.findMany({
      where: {
        userId,
        updatedAt: { gte: since },
        status: { not: "SUBMITTED" },
      },
      select: {
        id: true,
        status: true,
        updatedAt: true,
        note: { select: { title: true } },
      },
      take: 50,
      orderBy: { updatedAt: "desc" },
    }),
    prisma.roleApplication.findMany({
      where: {
        userId,
        updatedAt: { gte: since },
        status: { not: "SUBMITTED" },
      },
      select: { id: true, role: true, status: true, updatedAt: true },
      take: 30,
      orderBy: { updatedAt: "desc" },
    }),
    prisma.suggestionReply.findMany({
      where: {
        createdAt: { gte: since },
        userId: { not: userId },
        suggestion: {
          OR: [{ userId }, { note: { uploaderId: userId } }],
          note: { status: "PUBLISHED" },
        },
      },
      select: {
        id: true,
        createdAt: true,
        suggestion: {
          select: {
            id: true,
            page: true,
            note: { select: { title: true, id: true } },
          },
        },
      },
      take: 50,
      orderBy: { createdAt: "desc" },
    }),
    prisma.notificationRead.findMany({
      where: { userId, createdAt: { gte: since } },
      select: { eventId: true, removed: true },
    }),
  ]);
  const entries = [
    ...notes.map((n) => ({
      id: `note:${n.id}:${n.updatedAt.getTime()}`,
      title: n.verifiedAt
        ? "Document verified"
        : n.status === "REMOVED"
          ? "Document removed"
          : "Document updated",
      body: n.title,
      category: "Documents",
      href: "/my-uploads",
      date: n.updatedAt,
    })),
    ...suggestions.map((s) => ({
      id: `suggestion:${s.id}:${s.updatedAt.getTime()}`,
      title: `Suggestion: ${s.status.replaceAll("_", " ").toLowerCase()}`,
      body: s.note.title,
      category: "Suggestions",
      href: "/my-suggestions",
      date: s.updatedAt,
    })),
    ...apps.map((a) => ({
      id: `application:${a.id}:${a.updatedAt.getTime()}`,
      title: `Role application: ${a.status.replaceAll("_", " ").toLowerCase()}`,
      body: a.role.replaceAll("_", " "),
      category: "Applications",
      href: "/profile/applications",
      date: a.updatedAt,
    })),
    ...replies.map((r) => ({
      id: `reply:${r.id}`,
      title: "New reply to a suggestion",
      body: r.suggestion.note.title,
      category: "Suggestions",
      href: `/notes/${r.suggestion.note.id}/read?review=1&page=${r.suggestion.page}&suggestion=${r.suggestion.id}`,
      date: r.createdAt,
    })),
  ];
  const read = new Map(marks.map((m) => [m.eventId, m.removed]));
  return entries
    .sort((a, b) => b.date.getTime() - a.date.getTime())
    .filter((e) => read.get(e.id) !== true)
    .slice(0, 100)
    .map((e) => ({ ...e, read: read.has(e.id) }));
}
export async function GET() {
  const g = await requireActiveUser();
  if (!g.ok) return g.response;
  return jsonOk(await events(g.user.id));
}
export async function POST(request: Request) {
  const g = await requireActiveUser();
  if (!g.ok) return g.response;
  const p = z
    .object({
      action: z.enum(["read", "unread", "remove", "all"]),
      id: z.string().max(180).optional(),
    })
    .safeParse(await request.json().catch(() => null));
  if (!p.success) return jsonError("Invalid request");
  const all = await events(g.user.id);
  const selected =
    p.data.action === "all" ? all : all.filter((e) => e.id === p.data.id);
  if (!selected.length && p.data.action !== "all")
    return jsonError("Notification not found", 404);
  await prisma.$transaction(
    selected.map((e) =>
      p.data.action === "unread"
        ? prisma.notificationRead.deleteMany({
            where: { userId: g.user.id, eventId: e.id },
          })
        : prisma.notificationRead.upsert({
            where: { userId_eventId: { userId: g.user.id, eventId: e.id } },
            create: {
              userId: g.user.id,
              eventId: e.id,
              removed: p.data.action === "remove",
            },
            update: { removed: p.data.action === "remove" },
          }),
    ),
  );
  return jsonOk({ updated: true });
}
