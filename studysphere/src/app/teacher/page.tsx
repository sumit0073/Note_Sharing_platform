import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireActivePageUser } from "@/lib/session";
import { dashboardForRole } from "@/lib/permissions";
export default async function TeacherDashboard() {
 const user = await requireActivePageUser("/teacher");
 if (user.role !== "TEACHER") redirect(dashboardForRole(user.role));
 const notes = await prisma.note.findMany({ where: { uploaderId: user.id, status: { not: "REMOVED" } }, orderBy: { createdAt: "desc" }, take: 20 });
 return <section className="mx-auto max-w-6xl px-4 py-10"><h1 className="font-serif text-4xl">Teacher dashboard</h1><p className="mt-2 text-muted">Upload resources and propose corrections for review.</p>
 <div className="mt-6 flex flex-wrap gap-3"><Link href="/upload" className="rounded-full bg-forest px-4 py-2 text-white">Upload document</Link><Link href="/explore" className="rounded-full border border-line px-4 py-2">Find a document to revise</Link><Link href="/support" className="rounded-full border border-line px-4 py-2">Support</Link></div>
 <h2 className="mt-10 font-serif text-2xl">Your submissions</h2><div className="mt-4 space-y-3">{notes.length === 0 && <p>No submissions yet.</p>}{notes.map(note => <Link key={note.id} href={`/notes/${note.id}`} className="block rounded-xl border border-line bg-paper p-4"><p className="font-medium">{note.title}</p><p className="text-sm text-muted">{note.uploadPending ? "Uploading" : note.verifiedAt ? "Verified" : note.revisionOfId && note.status === "PENDING" ? "Revision awaiting verification" : "Unverified"}</p></Link>)}</div></section>;
}
