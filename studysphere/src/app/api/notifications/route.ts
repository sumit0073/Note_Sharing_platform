import { prisma } from "@/lib/db";
import { requireActiveUser } from "@/lib/session";
import { jsonOk, jsonError } from "@/lib/http";
import { z } from "zod";
import { getNotificationEvents } from "@/lib/notification-events";
export async function GET() {
  const g = await requireActiveUser();
  if (!g.ok) return g.response;
  return jsonOk(await getNotificationEvents(g.user.id), { headers: { "Cache-Control": "private, no-store" } });
}
export async function POST(request: Request) {
  const g = await requireActiveUser();
  if (!g.ok) return g.response;
  const p = z
    .object({
      action: z.enum(["read", "unread", "remove", "all"]),
      id: z.string().max(180).optional(),
    })
    .safeParse(await request.json().catch(() => null));
  if (!p.success) return jsonError("Invalid request");
  const all = await getNotificationEvents(g.user.id);
  const selected =
    p.data.action === "all" ? all : all.filter((e) => e.id === p.data.id);
  if (!selected.length && p.data.action !== "all")
    return jsonError("Notification not found", 404);
  await prisma.$transaction(
    selected.map((e) =>
      p.data.action === "unread"
        ? prisma.notificationRead.deleteMany({
            where: { userId: g.user.id, eventId: e.id },
          })
        : prisma.notificationRead.upsert({
            where: { userId_eventId: { userId: g.user.id, eventId: e.id } },
            create: {
              userId: g.user.id,
              eventId: e.id,
              removed: p.data.action === "remove",
            },
            update: { removed: p.data.action === "remove" },
          }),
    ),
  );
  return jsonOk({ updated: true });
}
