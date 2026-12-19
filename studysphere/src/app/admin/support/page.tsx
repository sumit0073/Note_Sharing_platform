import { requireModeratorPageUser } from "@/lib/session";
import { prisma } from "@/lib/db";
import Tickets from "@/app/support/tickets-client";
export default async function AdminSupportPage(){
 await requireModeratorPageUser("/admin/support");
 const tickets=await prisma.supportTicket.findMany({select:{id:true,subject:true,message:true,status:true,reply:true,user:{select:{name:true}}},orderBy:[{status:"asc"},{createdAt:"desc"}],take:200});
 return <Tickets initialTickets={tickets} staff/>;
}
