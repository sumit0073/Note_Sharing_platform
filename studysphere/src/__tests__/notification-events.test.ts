import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  queryRaw: vi.fn(),
  requireActiveUser: vi.fn(),
}));

vi.mock("@/lib/db", () => ({ prisma: { $queryRaw: mocks.queryRaw } }));
vi.mock("@/lib/session", () => ({ requireActiveUser: mocks.requireActiveUser }));

import { GET } from "@/app/api/notifications/route";
import { notificationEventsQuery } from "@/lib/notification-events";

describe("notification aggregation", () => {
  beforeEach(() => vi.resetAllMocks());

  it("parameterizes user identity and cutoff", () => {
    const id = "fixture' OR '1'='1";
    const since = new Date("2026-12-01T00:00:00.000Z");
    const query = notificationEventsQuery(id, since);
    expect(query.values).toEqual([id, since.toISOString()]);
    expect(query.text).not.toContain(id);
    expect(query.text).toContain("$1::text");
    expect(query.text).toContain("$2::timestamp");
  });

  it("does not query private data without active authorization", async () => {
    mocks.requireActiveUser.mockResolvedValue({ ok: false, response: new Response(null, { status: 401 }) });
    expect((await GET()).status).toBe(401);
    expect(mocks.queryRaw).not.toHaveBeenCalled();
  });

  it("loads the feed once for the verified user and disables shared caching", async () => {
    mocks.requireActiveUser.mockResolvedValue({ ok: true, user: { id: "fixture-user" } });
    mocks.queryRaw.mockResolvedValue([{
      id: "reply:reply-1", title: "New reply to a suggestion", body: "Sample",
      category: "Suggestions", href: "/notes/fixture/read", read: true,
      date: new Date("2026-12-20T00:00:00.123Z"),
    }]);
    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(mocks.queryRaw).toHaveBeenCalledTimes(1);
    expect(mocks.queryRaw.mock.calls[0][0].values[0]).toBe("fixture-user");
    expect(JSON.stringify(await response.json())).toContain("2026-12-20T00:00:00.123Z");
  });
});
