import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { jsonError, jsonOk } from "@/lib/http";
import { requireActiveUser } from "@/lib/session";
import { profileSchema } from "@/lib/validations";
import { profileSelect, serializeProfile } from "@/lib/profile";

export async function PATCH(request: Request) {
  const gate = await requireActiveUser("Unauthorized");
  if (!gate.ok) return gate.response;
  const parsed = profileSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError("Invalid profile details");
  const changes = parsed.data;
  if (gate.user.role !== "STUDENT" && ("semester" in changes || "program" in changes)) {
    return jsonError("Student academic fields are unavailable for your role", 403);
  }
  if (gate.user.role !== "TEACHER" && ("designation" in changes || "teachingExperience" in changes)) {
    return jsonError("Teacher academic fields are unavailable for your role", 403);
  }

  try {
    const user = await prisma.user.update({
      where: { id: gate.user.id, role: gate.user.role, status: "ACTIVE" },
      data: changes,
      select: profileSelect,
    });
    return jsonOk(serializeProfile(user));
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      return jsonError("Your account changed. Refresh and try again.", 409);
    }
    throw error;
  }
}
