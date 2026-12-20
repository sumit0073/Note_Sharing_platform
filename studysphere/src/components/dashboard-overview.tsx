import Link from "next/link";
import { ArrowRight, Bookmark, FileText, ShieldCheck, Download, MessageSquare, Sparkles, Upload } from "lucide-react";
import type { ActiveUser } from "@/lib/session";
import { ContinueReading, FocusTimer, TodayActivity } from "./study-dashboard-tools";
import { NoteCard, type NoteCardData } from "./note-card";

export type DashboardStats = { uploads: number; verified: number; bookmarks: number; downloads: number; suggestions: number };
export type DashboardCorrection = { id: string; noteId: string; title: string; page: number; body: string; status: string };

export function DashboardOverview({ user, stats, recommendations, corrections }: {
  user: ActiveUser;
  stats: DashboardStats;
  recommendations: NoteCardData[];
  corrections: DashboardCorrection[];
}) {
  return (
    <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0 space-y-5 xl:col-start-1 xl:row-start-1">
        <section className="overflow-hidden rounded-2xl bg-forest px-5 py-6 text-white sm:px-7 sm:py-7">
          <p className="text-sm text-white/85">{user.role === "TEACHER" ? "Teacher workspace" : "Student workspace"}</p>
          <h1 className="mt-2 font-serif text-3xl leading-tight sm:text-4xl">Welcome back, {user.name?.trim().split(/\s+/)[0] || "there"}</h1>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <Link href="/explore" className="inline-flex items-center gap-2 rounded-full bg-paper px-4 py-2.5 text-sm font-semibold text-forest-dark">Explore documents <ArrowRight size={16} aria-hidden /></Link>
            <Link href="/upload" className="inline-flex items-center gap-2 rounded-full border border-white/65 px-4 py-2.5 text-sm font-semibold text-white"><Upload size={16} aria-hidden /> Upload document</Link>
          </div>
        </section>
        <ContinueReading userId={user.id} />
      </div>
      <aside aria-label="Study tools" className="grid min-w-0 items-start gap-5 sm:grid-cols-2 xl:sticky xl:top-24 xl:col-start-2 xl:row-span-2 xl:row-start-1 xl:grid-cols-1">
        <FocusTimer userId={user.id} />
        <TodayActivity userId={user.id} />
        <p className="text-center text-xs text-muted sm:col-span-2 xl:col-span-1">Your timer, reading progress and activity are saved on this device.</p>
      </aside>
      <div className="min-w-0 space-y-5 xl:col-start-1 xl:row-start-2">
        {user.role === "TEACHER" && (
          <section className="rounded-2xl border bg-paper p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-serif text-2xl"><MessageSquare size={20} className="text-forest-dark" aria-hidden /> Document corrections</h2>
              <Link href="/my-uploads" className="text-sm font-semibold text-forest-dark hover:underline">My documents</Link>
            </div>
            {corrections.length ? <ul className="divide-y rounded-xl border px-4">
              {corrections.map((item) => <li key={item.id} className="py-3">
                <Link href={`/notes/${item.noteId}/read?page=${item.page}&review=1&suggestion=${item.id}`} className="block hover:underline">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold">{item.title}</span>
                    <span className="rounded-full bg-leaf px-2 py-1 text-xs text-forest-dark">{item.status.replaceAll("_", " ").toLowerCase()}</span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-sm text-muted">Page {item.page} · {item.body}</p>
                </Link>
              </li>)}
            </ul> : <p className="rounded-xl border border-dashed p-4 text-sm text-muted">No pending corrections on your uploaded documents.</p>}
          </section>
        )}
        <section aria-labelledby="recommendations-title" className="min-w-0">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 id="recommendations-title" className="flex items-center gap-2 font-serif text-2xl"><Sparkles size={20} className="text-forest-dark" aria-hidden /> Recommended documents</h2>
            <Link href="/explore" className="inline-flex items-center gap-1 text-sm font-semibold text-forest-dark hover:underline">Explore all <ArrowRight size={15} aria-hidden /></Link>
          </div>
          {recommendations.length ? <div className="grid min-w-0 gap-3 sm:grid-cols-2">{recommendations.map((note) => <NoteCard key={note.id} note={note} viewerId={user.id} />)}</div> :
            <p className="rounded-2xl border bg-paper p-5 text-sm text-muted">No published recommendations yet. <Link href="/explore" className="font-semibold text-forest-dark underline">Explore the library.</Link></p>}
        </section>
        <section className="rounded-2xl border bg-paper p-5">
          <h2 className="mb-3 font-serif text-xl">My contributions</h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              { name: "Uploads", value: stats.uploads, href: "/my-uploads", Icon: FileText },
              { name: "Verified", value: stats.verified, href: "/my-uploads", Icon: ShieldCheck },
              { name: "Bookmarks", value: stats.bookmarks, href: "/library", Icon: Bookmark },
              { name: "Downloads", value: stats.downloads, href: "/my-uploads", Icon: Download },
            ].map(({ name, value, href, Icon }) => <Link key={name} href={href} className="rounded-xl border p-3 hover:bg-parchment">
              <Icon size={16} className="mb-2 text-forest-dark" aria-hidden />
              <p className="font-serif text-2xl tabular-nums">{value}</p><p className="text-xs text-muted">{name}</p>
            </Link>)}
          </div>
          <Link href="/my-suggestions" className="mt-3 flex items-center gap-2 rounded-xl border px-3 py-3 hover:bg-parchment">
            <MessageSquare size={18} className="text-forest-dark" aria-hidden />
            <span className="flex-1 text-sm font-medium">My suggestions</span><span className="font-serif text-lg">{stats.suggestions}</span><ArrowRight size={16} className="text-forest-dark" aria-hidden />
          </Link>
        </section>
      </div>
    </div>
  );
}
