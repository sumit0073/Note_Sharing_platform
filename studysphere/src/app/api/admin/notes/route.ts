import { prisma } from "@/lib/db";
import { jsonError, jsonOk } from "@/lib/http";
import { requireModeratorUser } from "@/lib/session";
import { verifyStoredObject } from "@/lib/storage";
import { z } from "zod";

const patchSchema = z.object({
  id: z.string(),
  status: z.enum(["PUBLISHED", "REMOVED", "PENDING"]).optional(),
  verify: z.boolean().optional(),
}).refine((v) => Boolean(v.status) !== Boolean(v.verify), "Choose one moderation action");


export async function GET() {
  const gate = await requireModeratorUser();
  if (!gate.ok) return gate.response;
  const notes = await prisma.note.findMany({
    include: {
      uploader: { select: { name: true, email: true } },
      subject: true,
      _count: { select: { reports: true, ratings: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  return jsonOk(notes);
}

export async function PATCH(request: Request) {
  const gate = await requireModeratorUser();
  if (!gate.ok) return gate.response;
  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError("Invalid update");
  if (parsed.data.verify || parsed.data.status === "PUBLISHED") {
    const note = await prisma.note.findUnique({ where: { id: parsed.data.id } });
    if (!note || note.status === "REMOVED" || note.uploadPending || !note.fileUrl || note.fileUrl === "pending") {
      return jsonError("Only completed, available documents can be published or verified", 409);
    }
    if (note.revisionOfId && !parsed.data.verify && !note.verifiedAt) {
      return jsonError("A revision must be verified before publishing", 409);
    }
    if (parsed.data.verify && note.status !== "PUBLISHED" && !note.revisionOfId) return jsonError("Publish this document before verification", 409);
    if (parsed.data.verify && !note.verifiedAt && gate.user.role === "ASSISTANT_ADMIN" && note.uploaderId === gate.user.id) return jsonError("Ask another moderator or an admin to review your upload", 403);
    if (!await verifyStoredObject(note.fileUrl)) return jsonError("Stored document is unavailable", 409);
    const result = await prisma.note.updateMany({
      where: { id: note.id, fileUrl: note.fileUrl, status: note.status, uploadPending: false, updatedAt: note.updatedAt, ...(note.revisionOfId ? { revisionOf: { is: { status: "PUBLISHED" } } } : {}) },
      data: { status: "PUBLISHED", ...(parsed.data.verify ? { verifiedAt: new Date(), verifiedById: gate.user.id } : {}) },
    });
    if (result.count !== 1) return jsonError("Document changed during review; refresh and try again", 409);
    return jsonOk(await prisma.note.findUnique({ where: { id: note.id } }));
  }
  if (!parsed.data.status) return jsonError("Choose a moderation action");
  // Revoke upload completion even when moderation leaves the status PENDING.
  const note = await prisma.note.update({
    where: { id: parsed.data.id },
    data: { status: parsed.data.status, uploadPending: false },
  });
  // Preserve the original bytes for audit/recovery; REMOVED is inaccessible through public routes.
  return jsonOk(note);
}
