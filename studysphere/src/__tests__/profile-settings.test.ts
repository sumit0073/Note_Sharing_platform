import { beforeEach, describe, expect, it, vi } from "vitest";

const mock = vi.hoisted(() => ({ gate: vi.fn(), update: vi.fn() }));
vi.mock("@/lib/session", () => ({ requireActiveUser: mock.gate }));
vi.mock("@/lib/db", () => ({ prisma: { user: { update: mock.update } } }));

import { PATCH } from "@/app/api/profile/route";
import { profileSchema } from "@/lib/validations";

const req = (body: unknown) => new Request("http://localhost/api/profile", {
  method: "PATCH",
  body: JSON.stringify(body),
});
const identity = {
  name: "QA Student", email: "test@example.org", emailVerified: new Date(),
  department: "Computer Science", semester: 7, bio: "Existing bio", institution: null,
  program: null, designation: null, teachingExperience: null,
};

describe("profile settings update boundaries", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mock.gate.mockResolvedValue({ ok: true, user: { id: "account", role: "STUDENT", status: "ACTIVE" } });
    mock.update.mockResolvedValue(identity);
  });
  it("rejects unauthenticated requests before accessing a user", async () => {
    mock.gate.mockResolvedValue({ ok: false, response: new Response(null, { status: 401 }) });
    expect((await PATCH(req({ name: "QA User" }))).status).toBe(401);
    expect(mock.update).not.toHaveBeenCalled();
  });
  it("updates personal fields without clearing the academic profile", async () => {
    expect((await PATCH(req({ name: "Updated Name", bio: "" }))).status).toBe(200);
    expect(mock.update.mock.calls[0][0]).toMatchObject({
      where: { id: "account", role: "STUDENT", status: "ACTIVE" },
      data: { name: "Updated Name", bio: null },
    });
    expect(mock.update.mock.calls[0][0].data).not.toHaveProperty("semester");
  });
  it("accepts student academic details independently", async () => {
    expect((await PATCH(req({ institution: " QA University ", department: "Computer Science", program: "B.Tech", semester: 7 }))).status).toBe(200);
    expect(mock.update.mock.calls[0][0].data).toEqual({ institution: "QA University", department: "Computer Science", program: "B.Tech", semester: 7 });
  });
  it("allows clearing optional academic fields", async () => {
    expect((await PATCH(req({ semester: null, program: "", institution: "" }))).status).toBe(200);
    expect(mock.update.mock.calls[0][0].data).toEqual({ semester: null, program: null, institution: null });
  });
  it.each(["role", "email", "emailVerified", "status", "passwordHash", "id", "sessionVersion"])("rejects updates to protected %s", async (key) => {
    expect((await PATCH(req({ name: "Updated Name", [key]: "forged" }))).status).toBe(400);
    expect(mock.update).not.toHaveBeenCalled();
  });
  it("refuses teacher-only academic fields from students", async () => {
    expect((await PATCH(req({ designation: "Professor" }))).status).toBe(403);
    expect(mock.update).not.toHaveBeenCalled();
  });
  it("allows teacher academic fields without modifying the verified role", async () => {
    mock.gate.mockResolvedValue({ ok: true, user: { id: "account", role: "TEACHER", status: "ACTIVE" } });
    expect((await PATCH(req({ designation: "Assistant Professor", teachingExperience: "5 years" }))).status).toBe(200);
    expect(mock.update.mock.calls[0][0].data).toEqual({ designation: "Assistant Professor", teachingExperience: "5 years" });
  });
  it("refuses student-only fields from teachers", async () => {
    mock.gate.mockResolvedValue({ ok: true, user: { id: "account", role: "TEACHER", status: "ACTIVE" } });
    expect((await PATCH(req({ program: "B.Tech", semester: 6 }))).status).toBe(403);
    expect(mock.update).not.toHaveBeenCalled();
  });
  it("rejects out-of-range semester, non-numeric values and excessive text", () => {
    for (const semester of [0, 9, 1.5, "0", "9", true]) expect(profileSchema.safeParse({ semester }).success).toBe(false);
    expect(profileSchema.safeParse({ institution: "x".repeat(151) }).success).toBe(false);
    expect(profileSchema.safeParse({}).success).toBe(false);
  });
  it("returns verification status without exposing sensitive account fields", async () => {
    const response = await PATCH(req({ bio: "Updated" }));
    const data = (await response.json()).data;
    expect(data.emailVerified).toBe(true);
    expect(data).not.toHaveProperty("passwordHash");
    expect(data).not.toHaveProperty("sessionVersion");
  });
});
