import Link from "next/link";
import { notFound } from "next/navigation";
import { DashboardOverview } from "@/components/dashboard-overview";
import { Workspace } from "@/components/workspace";
import { PreviewSeed } from "./preview-seed";
import type { ActiveUser } from "@/lib/session";
import type { NoteCardData } from "@/components/note-card";

export const dynamic = "force-dynamic";
export default async function DashboardPreview({ searchParams }: { searchParams: Promise<{ role?: string; empty?: string }> }) {
  if (process.env.VERCEL_ENV === "production") notFound();
  const query = await searchParams;
  const role = query.role === "teacher" ? "TEACHER" : "STUDENT";
  const prefix = role === "TEACHER" ? "teacher" : "student";
  const user: ActiveUser = { id: `dashboard-demo-${prefix}${query.empty === "1" ? "-empty" : ""}`, name: "Sumit Kumar", role, status: "ACTIVE", email: null };
  const docs = [
    { id: `dashboard-demo-${prefix}-compiler`, title: "Compiler Design — Lexical Analysis", subject: "Compiler Design", format: "pdf", description: "Tokenization, finite automata, and the role of lexical analysis in a compiler." },
    { id: `dashboard-demo-${prefix}-ml`, title: "Machine Learning — Regression Notes", subject: "Machine Learning", format: "pdf", description: "Linear regression, model evaluation, and practical examples." },
    { id: `dashboard-demo-${prefix}-agile`, title: "Agile & DevOps — Unit II", subject: "Agile & DevOps", format: "docx", description: "Continuous delivery, Agile planning, and DevOps fundamentals." },
    { id: `dashboard-demo-${prefix}-data`, title: "Data Mining — Classification", subject: "Data Mining", format: "pptx", description: "Decision trees, classification metrics, and worked examples." },
  ];
  const recommendations: NoteCardData[] = docs.map((doc, i) => ({ id: doc.id, title: doc.title, description: doc.description, fileType: doc.format, subject: { name: doc.subject, department: "Computer Science", semester: 7 }, resourceType: "NOTES", verifiedAt: i === 3 ? null : "2026-12-01", avgRating: [4.8, 4.6, 4.5, 4.2][i], ratingCount: [24, 18, 9, 5][i], downloads: [93, 62, 41, 23][i], uploader: { name: "Example contributor" } }));
  return <>
    <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 pt-4 text-sm lg:px-8">
      <p className="text-muted">Dashboard design preview · Sample data only</p>
      <div className="flex flex-wrap gap-2">
        <Link href="/dashboard-preview" className={`rounded-full border px-4 py-2 font-semibold ${role === "STUDENT" ? "bg-leaf text-forest-dark" : "bg-paper"}`}>Student</Link>
        <Link href="/dashboard-preview?role=teacher" className={`rounded-full border px-4 py-2 font-semibold ${role === "TEACHER" ? "bg-leaf text-forest-dark" : "bg-paper"}`}>Teacher</Link>
        <Link href={`/dashboard-preview?role=${prefix}&empty=${query.empty === "1" ? "0" : "1"}`} className="rounded-full border bg-paper px-4 py-2">{query.empty === "1" ? "Sample activity" : "Empty activity"}</Link>
      </div>
    </div>
    {query.empty !== "1" && <PreviewSeed userId={user.id} documents={docs.map(({ id, title, subject, format }) => ({ id, title, subject, format }))} />}
    <Workspace user={user} active={role === "TEACHER" ? "/teacher" : "/dashboard"}>
      <DashboardOverview user={user} stats={{ uploads: 4, verified: 2, bookmarks: 8, downloads: 32, suggestions: 3 }} recommendations={recommendations} corrections={role === "TEACHER" ? [{ id: "sample-correction", noteId: docs[0].id, title: docs[0].title, page: 3, body: "Clarify the distinction between a token and a lexeme.", status: "SUBMITTED" }] : []} />
    </Workspace>
  </>;
}
