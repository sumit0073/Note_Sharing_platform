import { prisma } from "@/lib/db";
import { requireModeratorUser } from "@/lib/session";
import { jsonOk, jsonError } from "@/lib/http";
import { z } from "zod";
const schema = z.object({ id:z.string().min(1), reply:z.string().trim().min(2).max(2000) });
const select = { id:true, subject:true, message:true, status:true, reply:true, createdAt:true, user:{select:{name:true}} } as const;
export async function GET() {
 const gate = await requireModeratorUser();
 if (!gate.ok) return gate.response;
 return jsonOk(await prisma.supportTicket.findMany({select,orderBy:[{status:"asc"},{createdAt:"desc"}],take:200}));
}
export async function PATCH(request: Request) {
 const gate = await requireModeratorUser();
 if (!gate.ok) return gate.response;
 const parsed=schema.safeParse(await request.json().catch(()=>null));
 if (!parsed.success) return jsonError("Provide a reply");
 const result = await prisma.supportTicket.updateMany({where:{id:parsed.data.id,status:"OPEN"},data:{status:"RESOLVED",reply:parsed.data.reply,resolvedById:gate.user.id}});
 if (result.count!==1) return jsonError("Ticket not found or already resolved",409);
 return jsonOk({message:"Ticket resolved"});
}
