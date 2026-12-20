import { prisma } from "@/lib/db";
import { requireActiveUser } from "@/lib/session";
import { jsonOk, jsonError } from "@/lib/http";
import { canModerate } from "@/lib/permissions";
import { rateLimit } from "@/lib/rate-limit";
import { z } from "zod";

const rect = z
  .object({
    x: z.number().min(0).max(1),
    y: z.number().min(0).max(1),
    w: z.number().positive().max(1),
    h: z.number().positive().max(1),
  })
  .refine((r) => r.x + r.w <= 1.001 && r.y + r.h <= 1.001);
const create = z.object({
  action: z.literal("create"),
  noteId: z.string().min(1).max(80),
  page: z.number().int().min(1).max(10000),
  anchor: z.array(rect).min(1).max(60),
  quote: z.string().max(2000),
  kind: z.enum(["CORRECTION", "IMPROVEMENT", "TYPO", "MISSING"]),
  body: z.string().trim().min(5).max(2000),
});
const mutate = z.discriminatedUnion("action", [
  create,
  z.object({ action: z.literal("vote"), id: z.string(), enabled: z.boolean() }),
  z.object({
    action: z.literal("reply"),
    id: z.string(),
    body: z.string().trim().min(1).max(1000),
  }),
  z.object({
    action: z.literal("edit"),
    id: z.string(),
    body: z.string().trim().min(5).max(2000),
  }),
  z.object({ action: z.literal("withdraw"), id: z.string() }),
  z.object({
    action: z.literal("review"),
    id: z.string(),
    status: z.enum(["IN_REVIEW", "ACCEPTED", "REJECTED", "RESOLVED"]),
    feedback: z.string().trim().max(1000),
  }),
]);
export async function GET(request: Request) {
  const gate = await requireActiveUser();
  if (!gate.ok) return gate.response;
  const q = new URL(request.url).searchParams;
  const mine = q.get("mine") === "1";
  const noteId = q.get("noteId");
  const moderation = q.get("moderation") === "1";
  if (moderation && !canModerate(gate.user.role))
    return jsonError("Forbidden", 403);
  if (!mine && !noteId && !moderation) return jsonError("Choose a document");
  const rows = await prisma.suggestion.findMany({
    where: {
      note: { status: "PUBLISHED" },
      ...(mine
        ? { userId: gate.user.id }
        : noteId
          ? { noteId, status: { notIn: ["WITHDRAWN", "REJECTED"] } }
          : { status: { in: ["SUBMITTED", "IN_REVIEW", "ACCEPTED"] } }),
    },
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      note: { select: { id: true, title: true, uploaderId: true } },
      user: { select: { name: true, role: true } },
      replies: {
        take: 40,
        orderBy: { createdAt: "asc" },
        include: { user: { select: { name: true, role: true } } },
      },
      votes: { where: { userId: gate.user.id }, select: { userId: true } },
      _count: { select: { votes: true, replies: true } },
    },
  });
  return jsonOk(
    rows.map((s) => ({
      ...s,
      owned: s.userId === gate.user.id,
      voted: s.votes.length > 0,
      votes: undefined,
      userId: undefined,
      replies: s.replies.map((r) => ({ ...r, userId: undefined })),
    })),
  );
}
export async function POST(request: Request) {
  const gate = await requireActiveUser();
  if (!gate.ok) return gate.response;
  if (!rateLimit("suggestion:" + gate.user.id, 30, 60000).ok)
    return jsonError("Too many actions", 429);
  const parsed = mutate.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError("Invalid suggestion or action");
  const a = parsed.data;
  if (a.action === "create") {
    const note = await prisma.note.findFirst({
      where: { id: a.noteId, status: "PUBLISHED" },
      select: { id: true },
    });
    if (!note) return jsonError("Document not available", 404);
    const count = await prisma.suggestion.count({
      where: {
        userId: gate.user.id,
        noteId: a.noteId,
        createdAt: { gte: new Date(Date.now() - 86400000) },
      },
    });
    if (count >= 10) return jsonError("Daily suggestion limit reached", 429);
    const { action, ...data } = a;
    void action;
    return jsonOk(
      await prisma.suggestion.create({
        data: { ...data, userId: gate.user.id },
      }),
      201,
    );
  }
  const s = await prisma.suggestion.findFirst({
    where: { id: a.id, note: { status: "PUBLISHED" } },
    select: {
      id: true,
      userId: true,
      status: true,
      note: { select: { uploaderId: true } },
    },
  });
  if (!s) return jsonError("Suggestion not found", 404);
  if (a.action === "review") {
    if (
      !canModerate(gate.user.role) ||
      s.userId === gate.user.id ||
      s.note.uploaderId === gate.user.id
    )
      return jsonError("Independent moderator required", 403);
    if (a.status === "REJECTED" && !a.feedback)
      return jsonError("A rejection reason is required");
    const allowed: Record<string, string[]> = {
      SUBMITTED: ["IN_REVIEW", "ACCEPTED", "REJECTED"],
      IN_REVIEW: ["ACCEPTED", "REJECTED"],
      ACCEPTED: ["RESOLVED"],
    };
    if (!allowed[s.status]?.includes(a.status))
      return jsonError("Invalid status transition", 409);
    const result = await prisma.suggestion.updateMany({
      where: { id: s.id, status: s.status },
      data: {
        status: a.status,
        feedback: a.feedback,
        reviewedById: gate.user.id,
      },
    });
    return result.count
      ? jsonOk({ updated: true })
      : jsonError("Suggestion changed", 409);
  }
  if (a.action === "edit" || a.action === "withdraw") {
    if (s.userId !== gate.user.id) return jsonError("Forbidden", 403);
    const result = await prisma.suggestion.updateMany({
      where: { id: s.id, status: "SUBMITTED" },
      data: a.action === "edit" ? { body: a.body } : { status: "WITHDRAWN" },
    });
    return result.count
      ? jsonOk({ updated: true })
      : jsonError("This suggestion is already under review", 409);
  }
  if (["WITHDRAWN", "REJECTED"].includes(s.status))
    return jsonError("Discussion closed", 409);
  if (a.action === "vote") {
    if (s.userId === gate.user.id)
      return jsonError("Cannot vote on your own suggestion");
    if (a.enabled)
      await prisma.suggestionVote.upsert({
        where: {
          suggestionId_userId: { suggestionId: s.id, userId: gate.user.id },
        },
        create: { suggestionId: s.id, userId: gate.user.id },
        update: {},
      });
    else
      await prisma.suggestionVote.deleteMany({
        where: { suggestionId: s.id, userId: gate.user.id },
      });
    return jsonOk({ updated: true });
  }
  return jsonOk(
    await prisma.suggestionReply.create({
      data: { suggestionId: s.id, userId: gate.user.id, body: a.body },
    }),
    201,
  );
}
