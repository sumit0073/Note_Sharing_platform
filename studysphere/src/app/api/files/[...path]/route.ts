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

function fileMissingResponse(request: Request) {
  if (wantsHtml(request) || request.headers.get("sec-fetch-dest") === "iframe") {
    return new NextResponse(
      `<!DOCTYPE html><html><body style="font-family:sans-serif;padding:2rem;color:#1c1915;background:#fffaf2">This file is currently unavailable.</body></html>`,
      { status: 404, headers: { "Content-Type": "text/html; charset=utf-8" } },
    );
  }
  return jsonError("File not found", 404);
}

export async function GET(
  request: Request,
  context: { params: Promise<{ path: string[] }> },
) {
  const gate = await requireActiveUser("Sign in to preview notes");
  if (!gate.ok) {
    if (wantsHtml(request)) {
      const next = new URL(request.url).pathname;
      return NextResponse.redirect(loginUrl(request, next));
    }
    return gate.response;
  }

  const { path: segments } = await context.params;
  const relative = segments.join("/");
  const noteId = segments[0];
  const note = await prisma.note.findFirst({
    where: { id: noteId },
  });
  if (!note) return fileMissingResponse(request);
  const review = note.status === "PENDING" && note.revisionOfId && !note.uploadPending && (canModerate(gate.user.role) || gate.user.id === note.uploaderId);
  if (note.status !== "PUBLISHED" && !review) return fileMissingResponse(request);

  // Reject unrelated paths before any storage work.
  if (relative !== note.fileUrl) return fileMissingResponse(request);

  const ensured = review ? { relativePath: note.fileUrl, available: Boolean(await verifyStoredObject(note.fileUrl)), restored: false } : await ensureNoteFile(note);

  if (!ensured.available) return fileMissingResponse(request);
  const file = await openStoredFile(ensured.relativePath);
  if (!file) return fileMissingResponse(request);

  // PDFs can be saved directly from the embedded viewer, so the file
  // endpoint must never serve an unstamped alternative to the download route.
  const extension = ensured.restored ? "pdf" : note.fileType;
  const verified = note.status === "PUBLISHED" && Boolean(note.verifiedAt);
  try {
    const copy = await watermarkedDownload(file.stream, extension, verified);
    const filename = note.title.replace(/[^\w\- ]+/g, "") || "note";
    return new Response(copy.stream, {
      headers: {
        "Content-Type": copy.contentType,
        "Content-Disposition": `${extension === "pdf" ? "inline" : "attachment"}; filename="${filename} - ${verificationLabel(verified)}.${extension}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    await file.stream.cancel().catch(() => {});
    return jsonError("Unable to prepare the verification-stamped copy. The original is unchanged.", 422);
  }
}
