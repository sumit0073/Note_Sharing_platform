import { notFound } from "next/navigation";
import Link from "next/link";
import { Reader } from "@/components/reader";
const titles: Record<string, string> = { compiler: "Compiler Design — Lexical Analysis", ml: "Machine Learning — Regression Notes", agile: "Agile & DevOps — Unit II", data: "Data Mining — Classification" };
export default async function SampleReader({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ page?: string }> }) {
  if (process.env.VERCEL_ENV === "production") notFound();
  const { id } = await params;
  const match = /^dashboard-demo-(student|teacher)-(compiler|ml|agile|data)$/.exec(id);
  if (!match) notFound();
  const [, role, name] = match;
  const q = await searchParams;
  const title = titles[name];
  return <>
    <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2 px-4 pt-4 text-sm">
      <Link href={`/dashboard-preview?role=${role}`} className="font-semibold text-forest-dark hover:underline">← Back to dashboard preview</Link>
      <p className="text-muted">Sample PDF for testing progress · No real documents</p>
    </div>
    <Reader id={id} viewerId={`dashboard-demo-${role}`} title={title} subject={title.split(" — ")[0]} url="/dashboard-preview/file" initialPage={Math.min(12, Math.max(1, Math.trunc(Number(q.page)) || 1))} initialReview={false} />
  </>;
}
