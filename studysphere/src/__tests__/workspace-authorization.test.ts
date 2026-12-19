import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  gate: vi.fn(),
  findNote: vi.fn(),
  findSuggestion: vi.fn(),
  suggestionCreate: vi.fn(),
  suggestionCount: vi.fn(),
  suggestionUpdate: vi.fn(),
  findApp: vi.fn(),
  findRecentApp: vi.fn(),
  appCreate: vi.fn(),
  transaction: vi.fn(),
}));
vi.mock("@/lib/session", () => ({ requireActiveUser: mocks.gate }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: () => ({ ok: true }) }));
vi.mock("@/lib/db", () => ({
  prisma: {
    note: { findFirst: mocks.findNote },
    suggestion: {
      findFirst: mocks.findSuggestion,
      create: mocks.suggestionCreate,
      count: mocks.suggestionCount,
      updateMany: mocks.suggestionUpdate,
    },
    roleApplication: {
      findUnique: mocks.findApp,
      findFirst: mocks.findRecentApp,
      create: mocks.appCreate,
    },
    $transaction: mocks.transaction,
  },
}));
import { POST as suggest, GET as list } from "@/app/api/suggestions/route";
import {
  POST as apply,
  PATCH as decide,
} from "@/app/api/role-applications/route";
const req = (data: unknown) =>
  new Request("http://localhost", {
    method: "POST",
    body: JSON.stringify(data),
  });
function viewer(role = "STUDENT") {
  mocks.gate.mockResolvedValue({
    ok: true,
    user: { id: "student", role, status: "ACTIVE" },
  });
}
describe("workspace access controls", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    viewer();
    mocks.findSuggestion.mockResolvedValue({
      id: "s",
      userId: "author",
      status: "SUBMITTED",
      note: { uploaderId: "uploader" },
    });
  });
  it("rejects forged or out-of-page anchors", async () => {
    const r = await suggest(
      req({
        action: "create",
        noteId: "note",
        page: 1,
        anchor: [{ x: 0.9, y: 0, w: 0.5, h: 0.1 }],
        quote: "sample",
        kind: "CORRECTION",
        body: "Replace definition",
      }),
    );
    expect(r.status).toBe(400);
    expect(mocks.suggestionCreate).not.toHaveBeenCalled();
  });
  it("blocks hidden or missing documents", async () => {
    mocks.findNote.mockResolvedValue(null);
    expect(
      (
        await suggest(
          req({
            action: "create",
            noteId: "note",
            page: 1,
            anchor: [{ x: 0.1, y: 0, w: 0.5, h: 0.1 }],
            quote: "sample",
            kind: "CORRECTION",
            body: "Replace definition",
          }),
        )
      ).status,
    ).toBe(404);
  });
  it("blocks ordinary users from review", async () => {
    expect(
      (
        await suggest(
          req({ action: "review", id: "s", status: "ACCEPTED", feedback: "" }),
        )
      ).status,
    ).toBe(403);
    expect(mocks.suggestionUpdate).not.toHaveBeenCalled();
  });
  it("blocks ordinary users from moderation list", async () => {
    expect(
      (await list(new Request("http://localhost?moderation=1"))).status,
    ).toBe(403);
  });
  it("blocks changes to another user's suggestion", async () => {
    expect(
      (await suggest(req({ action: "edit", id: "s", body: "Edited text" })))
        .status,
    ).toBe(403);
  });
  it("blocks self-review by moderators", async () => {
    viewer("ADMIN");
    mocks.findSuggestion.mockResolvedValue({
      id: "s",
      userId: "student",
      status: "SUBMITTED",
      note: { uploaderId: "other" },
    });
    expect(
      (
        await suggest(
          req({ action: "review", id: "s", status: "ACCEPTED", feedback: "" }),
        )
      ).status,
    ).toBe(403);
  });
  it("does not expose administrator role applications", async () => {
    expect((await apply(req({ role: "ADMIN", institution: "X" }))).status).toBe(
      400,
    );
    expect(mocks.appCreate).not.toHaveBeenCalled();
  });
  it("does not allow assistant admins to appoint assistant admins", async () => {
    viewer("ASSISTANT_ADMIN");
    mocks.findApp.mockResolvedValue({
      id: "a",
      userId: "other",
      role: "ASSISTANT_ADMIN",
      status: "SUBMITTED",
    });
    expect((await decide(req({ id: "a", status: "APPROVED" }))).status).toBe(
      403,
    );
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
  it("does not activate assistant admin without 2FA", async () => {
    viewer("ADMIN");
    mocks.findApp.mockResolvedValue({
      id: "a",
      userId: "other",
      role: "ASSISTANT_ADMIN",
      status: "SUBMITTED",
    });
    expect((await decide(req({ id: "a", status: "APPROVED" }))).status).toBe(
      409,
    );
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
});
