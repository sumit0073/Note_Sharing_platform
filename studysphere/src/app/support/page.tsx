import { requireActivePageUser } from "@/lib/session";
import { prisma } from "@/lib/db";
import Tickets from "./tickets-client";
export default async function SupportPage(){
 const user=await requireActivePageUser("/support");
 const tickets=await prisma.supportTicket.findMany({where:{userId:user.id},select:{id:true,subject:true,message:true,status:true,reply:true},orderBy:{createdAt:"desc"},take:100});
 return <div className="mx-auto max-w-3xl px-4 py-10"><Tickets initialTickets={tickets}/></div>;
}
