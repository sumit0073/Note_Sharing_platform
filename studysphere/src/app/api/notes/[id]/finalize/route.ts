import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { jsonError, jsonOk } from "@/lib/http";
import { requireActiveUser } from "@/lib/session";
import { canSubmitRevision } from "@/lib/permissions";
import { isBlobStorageEnabled, verifyStoredObject } from "@/lib/storage";

/**
 * Confirms the reserved private Blob object exists, then publishes the PENDING note.
 * Required because Blob's onUploadCompleted webhook may not reach localhost.
 */
export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (!isBlobStorageEnabled()) {
    return jsonError("Blob storage is not configured", 400);
  }

  const gate = await requireActiveUser("Sign in to finish upload");
  if (!gate.ok) return gate.response;

  const { id } = await context.params;
  // The signed completion callback may publish before the browser finalizes.
  // Acknowledge an already-published note only for its current active owner.
  const alreadyPublished = async () => (await prisma.note.findFirst({
    where: {
      id,
      uploaderId: gate.user.id,
      status: "PUBLISHED",
      uploadPending: false,
      uploader: { is: { status: "ACTIVE" } },
    },
    include: { subject: true },
  })) ?? prisma.note.findFirst({ where: { id, uploaderId: gate.user.id, status: "PENDING", uploadPending: false, revisionOfId: { not: null }, uploader: { is: { status: "ACTIVE" } } }, include: { subject: true } });

  const note = await prisma.note.findFirst({
    where: {
      id,
      uploaderId: gate.user.id,
      status: "PENDING",
      uploadPending: true,
    },
  });
  if (!note) {
    const published = await alreadyPublished();
    return published ? jsonOk(published) : jsonError("Pending upload not found", 404);
  }

  if (note.revisionOfId && !canSubmitRevision(gate.user.role)) return jsonError("Revision permission revoked", 403);
  const stored = await verifyStoredObject(note.fileUrl);
  if (!stored) {
    return jsonError("Uploaded file not found in storage", 404);
  }

  if (stored.size > note.fileSize * 1.05 + 1024) {
    // Reject unexpectedly larger objects vs the size declared at prepare time.
    return jsonError("Uploaded file exceeds the declared size", 400);
  }

  try {
    const published = await prisma.note.update({
      // Recheck authorization in the write so a concurrent removal wins.
      where: {
        id: note.id,
        uploaderId: gate.user.id,
        status: "PENDING",
        uploadPending: true,
        fileUrl: note.fileUrl,
        uploader: { is: { status: "ACTIVE", ...(note.revisionOfId ? { role: { in: ["TEACHER", "ASSISTANT_ADMIN", "ADMIN"] } } : {}) } },
      },
      data: {
        status: note.revisionOfId ? "PENDING" : "PUBLISHED",
        uploadPending: false,
        fileSize: stored.size,
      },
      include: { subject: true },
    });

    return jsonOk(published);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      const published = await alreadyPublished();
      return published ? jsonOk(published) : jsonError("Pending upload is no longer available", 409);
    }
    throw error;
  }
}
