import { prisma } from "@/lib/db";
import { requireActiveUser } from "@/lib/session";
import { canModerate } from "@/lib/permissions";
import { jsonOk, jsonError } from "@/lib/http";
import { z } from "zod";
import { Prisma } from "@prisma/client";
const common = {
  institution: z.string().trim().min(2).max(150),
  department: z.string().trim().min(2).max(100),
  reason: z.string().trim().min(20).max(2000),
  agreement: z.literal(true),
};
const teacher = z.object({
  ...common,
  role: z.literal("TEACHER"),
  designation: z.string().trim().min(2).max(100),
  experience: z.string().trim().max(500),
  institutionEmail: z.string().email().max(254),
  facultyUrl: z
    .string()
    .url()
    .max(500)
    .refine((v) => v.startsWith("https://")),
});
const assistant = z.object({
  ...common,
  role: z.literal("ASSISTANT_ADMIN"),
  availability: z.string().min(1).max(100),
  experience: z.string().max(1000),
  scenario1: z.string().trim().min(10).max(1000),
  scenario2: z.string().trim().min(10).max(1000),
});
const appSchema = z.discriminatedUnion("role", [teacher, assistant]);
export async function GET(request: Request) {
  const gate = await requireActiveUser();
  if (!gate.ok) return gate.response;
  const review = new URL(request.url).searchParams.get("review") === "1";
  if (review && !canModerate(gate.user.role))
    return jsonError("Forbidden", 403);
  return jsonOk(
    await prisma.roleApplication.findMany({
      where: review
        ? {
            status: { in: ["SUBMITTED", "IN_REVIEW", "MORE_INFO"] },
            ...(gate.user.role === "ADMIN" ? {} : { role: "TEACHER" }),
          }
        : { userId: gate.user.id },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        user: {
          select: {
            name: true,
            email: true,
            role: true,
            createdAt: true,
            _count: { select: { notes: true, suggestions: true } },
          },
        },
      },
    }),
  );
}
export async function POST(request: Request) {
  const gate = await requireActiveUser();
  if (!gate.ok) return gate.response;
  const a = appSchema.safeParse(await request.json().catch(() => null));
  if (!a.success)
    return jsonError(a.error.issues[0]?.message ?? "Invalid application");
  if (
    gate.user.role !== "STUDENT" &&
    !(gate.user.role === "TEACHER" && a.data.role === "ASSISTANT_ADMIN")
  )
    return jsonError("Your role is not eligible", 403);
  const recent = await prisma.roleApplication.findFirst({
    where: {
      userId: gate.user.id,
      role: a.data.role,
      status: "REJECTED",
      updatedAt: { gt: new Date(Date.now() - 7 * 86400000) },
    },
  });
  if (recent)
    return jsonError(
      "Please wait 7 days after rejection before reapplying",
      409,
    );
  const { role, ...details } = a.data;
  try {
    return jsonOk(
      await prisma.roleApplication.create({
        data: { userId: gate.user.id, role, details },
      }),
      201,
    );
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")
      return jsonError("An application is already awaiting review", 409);
    throw e;
  }
}
export async function PATCH(request: Request) {
  const gate = await requireActiveUser();
  if (!gate.ok) return gate.response;
  const p = z
    .object({
      id: z.string(),
      status: z.enum([
        "WITHDRAWN",
        "IN_REVIEW",
        "MORE_INFO",
        "REJECTED",
        "APPROVED",
      ]),
      feedback: z.string().trim().max(1000).default(""),
    })
    .safeParse(await request.json().catch(() => null));
  if (!p.success) return jsonError("Invalid decision");
  const { id, status, feedback } = p.data;
  const app = await prisma.roleApplication.findUnique({
    where: { id },
    include: { user: { select: { role: true, status: true } } },
  });
  if (!app || !["SUBMITTED", "IN_REVIEW", "MORE_INFO"].includes(app.status))
    return jsonError("Application not available", 404);
  if (status === "WITHDRAWN") {
    if (app.userId !== gate.user.id) return jsonError("Forbidden", 403);
  } else {
    if (
      !canModerate(gate.user.role) ||
      app.userId === gate.user.id ||
      (app.role === "ASSISTANT_ADMIN" && gate.user.role !== "ADMIN")
    )
      return jsonError("Forbidden", 403);
    if (["REJECTED", "MORE_INFO"].includes(status) && !feedback)
      return jsonError("Please provide a reason");
    // Privileged role activation remains a separate administrator action until mandatory 2FA exists.
    if (status === "APPROVED" && app.role === "ASSISTANT_ADMIN")
      return jsonError(
        "Assistant admin activation is deferred until secure 2FA is implemented",
        409,
      );
  }
  const result = await prisma.$transaction(async (tx) => {
    const updated = await tx.roleApplication.updateMany({
      where: { id, status: app.status },
      data: {
        status,
        feedback,
        reviewedById: status === "WITHDRAWN" ? null : gate.user.id,
      },
    });
    if (updated.count !== 1) return false;
    if (status === "APPROVED") {
      const changed = await tx.user.updateMany({
        where: { id: app.userId, status: "ACTIVE", role: "STUDENT" },
        data: { role: "TEACHER", sessionVersion: { increment: 1 } },
      });
      if (changed.count !== 1)
        throw new Error("Applicant is no longer eligible");
    }
    return true;
  });
  return result
    ? jsonOk({ updated: true })
    : jsonError("Application changed", 409);
}
