import { beforeEach, describe, expect, it, vi } from "vitest";
import { PDFDocument } from "pdf-lib";

const { gate, find, ensure, open, update } = vi.hoisted(() => ({
  gate: vi.fn(), find: vi.fn(), ensure: vi.fn(), open: vi.fn(), update: vi.fn(),
}));
vi.mock("@/lib/session", () => ({ requireActiveUser: gate }));
vi.mock("@/lib/db", () => ({ prisma: { note: { findFirst: find, findUnique: find, update } } }));
vi.mock("@/lib/note-files", () => ({ ensureNoteFile: ensure }));
vi.mock("@/lib/storage", () => ({ openStoredFile: open }));

import { GET as preview } from "@/app/api/files/[...path]/route";
import { GET as download } from "@/app/api/notes/[id]/download/route";

const note = { id: "note-1", fileUrl: "note-1/file.pdf", status: "PUBLISHED", title: "Notes", fileType: "pdf" };
const request = new Request("https://example.com/api/files/note-1/file.pdf");
const context = (filename = "file.pdf") => ({ params: Promise.resolve({ path: ["note-1", filename] }) });

describe("file stream ownership", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    gate.mockResolvedValue({ ok: true, user: { id: "student", role: "STUDENT" } });
    find.mockResolvedValue(note);
    ensure.mockResolvedValue({ relativePath: note.fileUrl, available: true });
  });

  it("rejects incorrect preview filenames before touching storage", async () => {
    expect((await preview(request, context("wrong.pdf"))).status).toBe(404);
    expect(ensure).not.toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();
  });

  it("does not open unavailable files", async () => {
    ensure.mockResolvedValue({ relativePath: note.fileUrl, available: false });
    expect((await preview(request, context())).status).toBe(404);
    expect(open).not.toHaveBeenCalled();
  });

  async function pdfStream() {
    const pdf = await PDFDocument.create(); pdf.addPage([300, 400]);
    const bytes = await pdf.save();
    return { stream: new ReadableStream({ start(c) { c.enqueue(bytes); c.close(); } }), bytes };
  }

  it("serves a stamped, labelled PDF preview rather than a raw bypass", async () => {
    const { stream, bytes } = await pdfStream();
    open.mockResolvedValue({ stream, contentType: "invalid\nheader" });
    const response = await preview(request, context());
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/pdf");
    expect(response.headers.get("content-disposition")).toContain("UNVERIFIED.pdf");
    const stamped = new Uint8Array(await response.arrayBuffer());
    expect(stamped).not.toEqual(bytes);
    expect((await PDFDocument.load(stamped)).getPage(0).getHeight()).toBeGreaterThan(400);
    expect(open).toHaveBeenCalledWith(note.fileUrl);
  });

  it("rejects invalid PDF bytes instead of exposing an unstamped original", async () => {
    open.mockResolvedValue({ stream: new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode("pdf")); c.close(); } }) });
    expect((await preview(request, context())).status).toBe(422);
    expect(update).not.toHaveBeenCalled();
  });

  it("does not count a failed download", async () => {
    open.mockResolvedValue({ stream: new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode("pdf")); c.close(); } }) });
    expect((await download(request, { params: Promise.resolve({ id: note.id }) })).status).toBe(422);
    expect(update).not.toHaveBeenCalled();
  });

  it("returns a verified labelled download after successfully stamping", async () => {
    find.mockResolvedValue({ ...note, verifiedAt: new Date() });
    const { stream } = await pdfStream(); open.mockResolvedValue({ stream });
    const response = await download(request, { params: Promise.resolve({ id: note.id }) });
    expect(response.status).toBe(200);
    expect(response.headers.get("content-disposition")).toBe('attachment; filename="Notes - VERIFIED.pdf"');
    expect(update).toHaveBeenCalledOnce();
  });

  it("fails without returning a file if updating the counter fails", async () => {
    const { stream } = await pdfStream(); open.mockResolvedValue({ stream });
    update.mockRejectedValue(new Error("database unavailable"));
    await expect(download(request, { params: Promise.resolve({ id: note.id }) })).rejects.toThrow("database unavailable");
  });
});
