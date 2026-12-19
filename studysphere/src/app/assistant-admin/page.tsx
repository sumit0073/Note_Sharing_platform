import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireActivePageUser } from "@/lib/session";
import { dashboardForRole } from "@/lib/permissions";
export default async function AssistantAdminDashboard() {
 const user = await requireActivePageUser("/assistant-admin");
 if (user.role !== "ASSISTANT_ADMIN") redirect(dashboardForRole(user.role));
 const [unverified, revisions, reports, tickets] = await Promise.all([
 prisma.note.count({where:{status:"PUBLISHED",verifiedAt:null}}),
 prisma.note.count({where:{status:"PENDING",uploadPending:false,revisionOfId:{not:null}}}),
 prisma.report.count({where:{status:"OPEN"}}),
 prisma.supportTicket.count({where:{status:"OPEN"}})
 ]);
 return <section className="mx-auto max-w-6xl px-4 py-10"><h1 className="font-serif text-4xl">Assistant admin dashboard</h1><p className="mt-2 text-muted">Verify documents, review revisions, and respond to user issues.</p>
 <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[{label:"Unverified documents",value:unverified,href:"/admin/notes"},{label:"Pending revisions",value:revisions,href:"/admin/notes"},{label:"Open reports",value:reports,href:"/admin/reports"},{label:"Open queries",value:tickets,href:"/admin/support"}].map(x=><Link key={x.label} href={x.href} className="rounded-xl border border-line bg-paper p-5"><p className="font-serif text-3xl">{x.value}</p><p className="text-sm text-muted">{x.label}</p></Link>)}</div><Link href="/upload" className="mt-6 inline-block rounded-full bg-forest px-4 py-2 text-white">Upload document</Link></section>;
}
