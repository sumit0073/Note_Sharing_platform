import { prisma } from "@/lib/db";
import { requireActiveUser } from "@/lib/session";
import { jsonOk, jsonError } from "@/lib/http";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import { z } from "zod";
const schema = z.object({ subject: z.string().trim().min(4).max(120), message: z.string().trim().min(10).max(2000) });
const select = { id:true, subject:true, message:true, status:true, reply:true, createdAt:true } as const;
export async function GET() {
 const gate = await requireActiveUser();
 if (!gate.ok) return gate.response;
 return jsonOk(await prisma.supportTicket.findMany({where:{userId:gate.user.id},select,orderBy:{createdAt:"desc"},take:100}));
}
export async function POST(request: Request) {
 const gate = await requireActiveUser();
 if (!gate.ok) return gate.response;
 if (!rateLimit(clientKey(request,`support:${gate.user.id}`),5,60*60_000).ok) return jsonError("Too many support requests",429);
 const parsed = schema.safeParse(await request.json().catch(()=>null));
 if (!parsed.success) return jsonError("Provide a subject and message");
 return jsonOk(await prisma.supportTicket.create({data:{...parsed.data,userId:gate.user.id},select}),201);
}
