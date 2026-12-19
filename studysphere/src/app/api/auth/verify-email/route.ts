import { prisma } from "@/lib/db";
import { jsonError, jsonOk } from "@/lib/http";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const token = typeof body?.token === "string" ? body.token : "";
  if (!token) return jsonError("Verification token is required");

  const record = await prisma.verificationToken.findUnique({
    where: { token },
  });
  if (!record || record.expiresAt < new Date()) {
    return jsonError("This verification link is invalid or has expired");
  }

  const tokenInvalid = new Error("Verification token no longer valid");
  try {
    const activated = await prisma.$transaction(async (tx) => {
      const activation = await tx.user.updateMany({
        where: {
          id: record.userId,
          status: "PENDING_VERIFICATION",
          verificationTokens: { some: { token, expiresAt: { gte: new Date() } } },
        },
        data: { emailVerified: new Date(), status: "ACTIVE" },
      });
      if (activation.count !== 1) return false;

      const consumed = await tx.verificationToken.deleteMany({
        where: { token, userId: record.userId, expiresAt: { gte: new Date() } },
      });
      // Abort the activation if the token was concurrently revoked or expired.
      if (consumed.count !== 1) throw tokenInvalid;
      await tx.verificationToken.deleteMany({ where: { userId: record.userId } });
      return true;
    });
    if (!activated) return jsonError("This verification link is no longer valid for this account");
  } catch (error) {
    if (error === tokenInvalid) return jsonError("This verification link is no longer valid for this account");
    throw error;
  }

  return jsonOk({ message: "Email verified. You can now sign in." });
}
