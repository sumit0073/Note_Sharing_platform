import { prisma } from "@/lib/db";
import { jsonError } from "@/lib/http";
import { loginUrl, wantsHtml } from "@/lib/app-origin";
import { requireActiveUser } from "@/lib/session";
import { canModerate } from "@/lib/permissions";
import { verifyStoredObject } from "@/lib/storage";
import { openStoredFile } from "@/lib/storage";
import { ensureNoteFile } from "@/lib/note-files";
import { NextResponse } from "next/server";
import { verificationLabel, watermarkedDownload } from "@/lib/document-watermark";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const gate = await requireActiveUser("Sign in to download notes");
  if (!gate.ok) {
    if (wantsHtml(request)) {
      return NextResponse.redirect(loginUrl(request, `/notes/${id}`));
    }
    return gate.response;
  }

  const note = await prisma.note.findUnique({ where: { id } });
  const review = note?.status === "PENDING" && note.revisionOfId && !note.uploadPending && (canModerate(gate.user.role) || gate.user.id === note.uploaderId);
  if (!note || (note.status !== "PUBLISHED" && !review)) {
    return jsonError("Note not found", 404);
  }

  const ensured = review ? { relativePath: note.fileUrl, available: Boolean(await verifyStoredObject(note.fileUrl)), restored: false } : await ensureNoteFile(note);
  const file = ensured.available
    ? await openStoredFile(ensured.relativePath)
    : null;
  if (!file) {
    if (wantsHtml(request)) {
      return new NextResponse(
        "This file is currently unavailable. Please try again later.",
        { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } },
      );
    }
    return jsonError("File missing", 404);
  }

  const extension = ensured.restored ? "pdf" : note.fileType;
  const verified = note.status === "PUBLISHED" && Boolean(note.verifiedAt);
  let copy: Awaited<ReturnType<typeof watermarkedDownload>>;
  try {
    copy = await watermarkedDownload(file.stream, extension, verified);
  } catch {
    await file.stream.cancel().catch(() => {});
    return jsonError("Unable to prepare the verification-stamped copy. The original is unchanged.", 422);
  }
  try {
    if (!review) await prisma.note.update({
      where: { id },
      data: { downloads: { increment: 1 } },
    });

    const filename = note.title.replace(/[^\w\- ]+/g, "") || "note";

    return new Response(copy.stream, {
      headers: {
        "Content-Type": copy.contentType,
        "Content-Disposition": `attachment; filename="${filename} - ${verificationLabel(verified)}.${extension}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    await copy.stream.cancel().catch(() => {});
    throw error;
  }
}
