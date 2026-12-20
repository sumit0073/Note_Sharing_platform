"use client";

import Link from "next/link";
import { ArrowRight, BookOpen, Clock3, FileText, History, Play, Pause, RotateCcw, X } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent, type CSSProperties } from "react";
import { changeTimer, clockMinutes, emptyDay, formatGroup, formatStudyTime, localDateKey, settleTimer, timerRemaining, type ActivityDocument, type ReadingEntry, type TimerAction } from "@/lib/study-activity";
import { mutateStudy, useStudyState } from "./use-study-activity";
import { Dialog } from "./dialog";

const panel = "min-w-0 rounded-2xl border border-line bg-paper p-5";
const action = "inline-flex items-center justify-center gap-2 rounded-full bg-forest px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest";
const secondary = "inline-flex items-center justify-center gap-2 rounded-full border border-line px-3 py-2.5 text-sm font-semibold hover:bg-parchment focus-visible:outline-2 focus-visible:outline-forest";

function ReadingRow({ entry }: { entry: ReadingEntry }) {
  const progress = Math.round(entry.page / entry.totalPages * 100);
  return (
    <article className="flex min-w-0 flex-col gap-3 rounded-xl border border-line bg-paper p-4">
      <div className="flex min-w-0 items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-leaf text-forest-dark"><FileText size={21} aria-hidden /></span>
        <div className="min-w-0">
          <h3 className="line-clamp-2 text-base font-semibold leading-snug">{entry.title}</h3>
          <p className="mt-1 truncate text-xs text-muted">{entry.subject} · {formatGroup(entry.format)}</p>
        </div>
      </div>
      <div className="mt-auto">
        <div className="mb-1.5 flex justify-between gap-2 text-xs text-muted">
          <span>Page {entry.page} of {entry.totalPages}</span><span>{progress}%</span>
        </div>
        <div role="progressbar" aria-label={`${entry.title} reading position`} aria-valuenow={progress} className="h-1.5 overflow-hidden rounded-full bg-leaf">
          <div className="h-full rounded-full bg-forest" style={{ width: `${progress}%` }} />
        </div>
      </div>
      <Link href={`/notes/${encodeURIComponent(entry.id)}/read?page=${entry.page}`} className="flex items-center justify-between gap-2 text-sm font-semibold text-forest-dark hover:underline">
        Resume reading <ArrowRight size={16} aria-hidden />
      </Link>
    </article>
  );
}

export function ContinueReading({ userId }: { userId: string }) {
  const { history } = useStudyState(userId);
  return (
    <section aria-labelledby="continue-reading-title" className={panel}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 id="continue-reading-title" className="flex items-center gap-2 font-serif text-2xl"><BookOpen size={20} className="text-forest-dark" aria-hidden /> Continue reading</h2>
        <Dialog label="Reading history" trigger={<span className="inline-flex items-center gap-1.5 text-sm font-semibold text-forest-dark hover:underline"><History size={16} aria-hidden /> View history</span>}>
          <p className="mb-4 text-sm text-muted">Your most recent PDF reading positions, saved on this device.</p>
          <div className="grid gap-3 sm:grid-cols-2">{history.map((entry) => <ReadingRow key={entry.id} entry={entry} />)}</div>
          {!history.length && <p className="rounded-xl border p-5 text-muted">You haven’t opened a PDF in the reader yet.</p>}
        </Dialog>
      </div>
      {history.length ? <div className="grid min-w-0 gap-3 sm:grid-cols-2">{history.slice(0, 2).map((entry) => <ReadingRow key={entry.id} entry={entry} />)}</div> : (
        <div className="flex flex-col items-start gap-3 rounded-xl border border-dashed p-5">
          <p className="text-sm text-muted">Pick up where you left off. Your PDF reading position will appear here when you open a document in the reader.</p>
          <Link href="/explore" className={action}>Explore documents <ArrowRight size={16} aria-hidden /></Link>
        </div>
      )}
    </section>
  );
}

function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, []);
  return now;
}

export function FocusTimer({ userId }: { userId: string }) {
  const { timer } = useStudyState(userId);
  const now = useNow();
  const remaining = timerRemaining(timer, now);
  const running = timer.endsAt !== null && remaining > 0;
  const paused = !running && remaining > 0 && remaining < timer.durationMinutes * 60;
  const editable = !running && !paused;
  const angle = (editable ? timer.durationMinutes : remaining / 60) * 6;
  const dispatch = (event: TimerAction) => mutateStudy(userId, (state) => changeTimer(state, event));
  useEffect(() => {
    if (timer.endsAt !== null && remaining === 0) mutateStudy(userId, (state) => settleTimer(state));
  }, [userId, timer.endsAt, remaining]);

  function setPointer(e: PointerEvent<HTMLDivElement>) {
    if (!editable) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - (rect.left + rect.width / 2);
    const y = e.clientY - (rect.top + rect.height / 2);
    if (Math.hypot(x, y) >= rect.width * .2) dispatch({ type: "duration", minutes: clockMinutes(x, y) });
  }
  return (
    <section aria-labelledby="focus-timer-title" className={panel}>
      <div className="flex items-center justify-between gap-2">
        <h2 id="focus-timer-title" className="flex items-center gap-2 font-serif text-2xl"><Clock3 size={20} className="text-forest-dark" aria-hidden /> Focus timer</h2>
        <span className="rounded-full bg-leaf px-2.5 py-1 text-xs font-semibold text-forest-dark">{running ? "Focusing" : paused ? "Paused" : remaining === 0 ? "Complete" : "Ready"}</span>
      </div>
      <div
        role="slider"
        aria-label="Focus duration"
        aria-valuemin={5}
        aria-valuemax={60}
        aria-valuenow={timer.durationMinutes}
        aria-valuetext={`${timer.durationMinutes} minutes`}
        aria-disabled={!editable}
        tabIndex={editable ? 0 : -1}
        onPointerDown={(e) => { if (editable) { e.currentTarget.setPointerCapture(e.pointerId); setPointer(e); } }}
        onPointerMove={(e) => { if (editable && e.currentTarget.hasPointerCapture(e.pointerId)) setPointer(e); }}
        onKeyDown={(e) => {
          if (!editable) return;
          const minutes = e.key === "Home" ? 5 : e.key === "End" ? 60 : ["ArrowRight", "ArrowUp"].includes(e.key) ? timer.durationMinutes + 5 : ["ArrowLeft", "ArrowDown"].includes(e.key) ? timer.durationMinutes - 5 : null;
          if (minutes !== null) { e.preventDefault(); dispatch({ type: "duration", minutes }); }
        }}
        className={`relative mx-auto mt-5 aspect-square w-full max-w-[230px] touch-none select-none rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-forest ${editable ? "cursor-grab active:cursor-grabbing" : ""}`}
        style={{ "--timer-angle": `${angle}deg` } as CSSProperties}
      >
        <div className="absolute inset-[10%] rounded-full" style={{ background: `conic-gradient(var(--forest) ${angle}deg, var(--leaf) 0deg)` }} />
        <div className="absolute inset-[13%] rounded-full bg-paper" />
        {Array.from({ length: 12 }, (_, i) => {
          const rad = (i * 30 - 90) * Math.PI / 180;
          return <span key={i} className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 text-[10px] font-semibold tabular-nums text-muted" style={{ left: `${50 + 46 * Math.cos(rad)}%`, top: `${50 + 46 * Math.sin(rad)}%` }}>{i * 5 || 60}</span>;
        })}
        <div className="pointer-events-none absolute inset-[10%] rotate-[var(--timer-angle)] rounded-full">
          <span className="absolute left-1/2 top-0 size-4 -translate-x-1/2 -translate-y-1/4 rounded-full border-2 border-paper bg-forest shadow-sm" />
        </div>
        <div className="pointer-events-none absolute inset-[15%] flex flex-col items-center justify-center">
          <p className="font-serif text-[2.7rem] leading-none tabular-nums">{String(Math.floor(remaining / 60)).padStart(2, "0")}:{String(remaining % 60).padStart(2, "0")}</p>
          <span className="mt-1 text-xs text-muted">{remaining === 0 ? "Well done!" : running ? "Stay focused" : paused ? "Paused" : "minutes : seconds"}</span>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-center gap-2 text-sm text-muted">
        <label htmlFor={`focus-${userId}`}>Custom minutes</label>
        <input id={`focus-${userId}`} key={timer.durationMinutes} disabled={!editable} type="number" min={5} max={60} step={1} defaultValue={timer.durationMinutes}
          onBlur={(e) => { const n = Number(e.target.value); if (e.target.value && Number.isInteger(n) && n >= 5 && n <= 60) dispatch({ type: "duration", minutes: n }); else e.target.value = String(timer.durationMinutes); }}
          onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
          className="w-[64px] rounded-lg border bg-parchment px-2 py-1.5 text-center text-ink disabled:opacity-60" />
      </div>
      <p className="mt-2 text-center text-xs text-muted">Drag the dial · 5–60 minutes</p>
      <div className="mt-4 grid grid-cols-[1fr_auto] gap-2">
        <button type="button" className={action} onClick={() => dispatch({ type: running ? "pause" : "start" })}>{running ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}{running ? "Pause" : paused ? "Resume" : "Start focus"}</button>
        <button type="button" className={secondary} onClick={() => dispatch({ type: "reset" })} aria-label="Reset focus timer" title="Reset timer"><RotateCcw size={16} aria-hidden /></button>
      </div>
      <p aria-live="polite" className="sr-only">{remaining === 0 ? "Focus session complete" : running ? "Focus timer running" : paused ? "Focus timer paused" : "Focus timer ready"}</p>
    </section>
  );
}

const groups = ["PDF", "DOCX", "PPTX", "Other"] as const;
const colors = ["var(--forest)", "var(--gold)", "var(--terracotta)", "#649a9b"];
type Filter = "All" | typeof groups[number];

function ActivityRing({ documents, small = false }: { documents: ActivityDocument[]; small?: boolean }) {
  const totals = groups.map((group) => documents.filter((d) => formatGroup(d.format) === group).reduce((sum, d) => sum + d.seconds, 0));
  const total = totals.reduce((a, b) => a + b, 0);
  let position = 0;
  const stops = totals.map((seconds, i) => {
    const start = position;
    position += total ? seconds / total * 100 : 0;
    return `${colors[i]} ${start}% ${position}%`;
  });
  return (
    <div className={`mx-auto flex w-full flex-col items-center ${small ? "" : "max-w-[220px]"}`}>
      <div className="relative aspect-square w-full max-w-[154px] rounded-full" style={{ background: total > 0 ? `conic-gradient(${stops.join(",")})` : "var(--leaf)" }} aria-label={`Document page time: ${formatStudyTime(total)}`}>
        <div className="absolute inset-[13%] flex flex-col items-center justify-center rounded-full bg-paper">
          <span className="font-serif text-3xl tabular-nums">{formatStudyTime(total)}</span><span className="text-xs text-muted">Document time</span>
        </div>
      </div>
      <div className="mt-4 grid w-full grid-cols-2 gap-x-3 gap-y-2">
        {groups.map((group, i) => <div className="flex min-w-0 items-center justify-between gap-1 text-xs" key={group}><span className="flex items-center gap-1.5 text-muted"><span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: colors[i] }} />{group}</span><span className="font-medium tabular-nums">{formatStudyTime(totals[i])}</span></div>)}
      </div>
    </div>
  );
}

export function TodayActivity({ userId }: { userId: string }) {
  const state = useStudyState(userId);
  const now = useNow();
  const settled = settleTimer(state, now);
  const day = settled.day.date === localDateKey(now) ? settled.day : emptyDay(now);
  const [filter, setFilter] = useState<Filter>("All");
  const trigger = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const animation = useRef<Animation | null>(null);
  const closing = useRef(false);
  const filtered = day.documents.filter((d) => filter === "All" || formatGroup(d.format) === filter);
  const transformFromCard = () => {
    const card = trigger.current?.getBoundingClientRect();
    const target = dialog.current?.getBoundingClientRect();
    if (!card || !target || !target.width || !target.height) return "none";
    return `translate(${card.left - target.left}px, ${card.top - target.top}px) scale(${card.width / target.width}, ${card.height / target.height})`;
  };
  function open() {
    const element = dialog.current;
    if (!element || element.open) return;
    closing.current = false;
    setFilter("All");
    element.showModal();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    animation.current = element.animate([{ transform: transformFromCard(), opacity: .65, borderRadius: "16px" }, { transform: "none", opacity: 1 }], { duration: 500, easing: "cubic-bezier(.22, .8, .24, 1)" });
  }
  function close() {
    const element = dialog.current;
    if (!element?.open || closing.current) return;
    closing.current = true;
    animation.current?.cancel();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { element.close(); return; }
    animation.current = element.animate([{ transform: "none", opacity: 1 }, { transform: transformFromCard(), opacity: .45 }], { duration: 420, easing: "cubic-bezier(.5, 0, .85, .4)", fill: "forwards" });
    void animation.current.finished.then(() => { element.close(); animation.current?.cancel(); }).catch(() => {});
  }
  return (
    <>
      <button type="button" ref={trigger} onClick={open} aria-haspopup="dialog" className={`${panel} w-full text-left transition hover:border-forest/50 focus-visible:outline-2 focus-visible:outline-forest`}>
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="font-serif text-2xl">Today’s activity</h2>
          <ArrowRight size={18} className="shrink-0 text-forest-dark" aria-hidden />
        </div>
        <ActivityRing documents={day.documents} small />
        <div className="mt-4 grid grid-cols-2 gap-3 border-t pt-3">
          <div><p className="font-serif text-xl tabular-nums">{day.documents.length}</p><p className="text-xs text-muted">Documents opened</p></div>
          <div><p className="font-serif text-xl tabular-nums">{formatStudyTime(day.focusSeconds)}</p><p className="text-xs text-muted">Completed focus</p></div>
        </div>
        <p className="mt-3 text-sm font-semibold text-forest-dark">View activity details</p>
      </button>
      <dialog ref={dialog} aria-labelledby="activity-dialog-title" onCancel={(e) => { e.preventDefault(); close(); }} onClick={(e) => { if (e.target === e.currentTarget) close(); }}
        className="dashboard-activity-dialog m-auto max-h-[90dvh] w-[min(94vw,980px)] origin-top-left overflow-y-auto rounded-3xl border border-line bg-paper p-0 text-ink shadow-2xl backdrop:bg-black/45 backdrop:backdrop-blur-sm">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b bg-paper px-5 py-4">
          <div><h2 id="activity-dialog-title" className="font-serif text-2xl">Today’s activity</h2><p suppressHydrationWarning className="text-xs text-muted">{new Date(now).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })}</p></div>
          <button type="button" onClick={close} className="grid size-9 shrink-0 place-items-center rounded-full border hover:bg-parchment" aria-label="Close activity"><X size={20} aria-hidden /></button>
        </div>
        <div className="grid gap-5 p-5 md:grid-cols-[240px_minmax(0,1fr)]">
          <div className="rounded-2xl border bg-parchment/40 p-4">
            <ActivityRing documents={filtered} />
            <div className="mt-5 border-t pt-4">
              <p className="text-sm text-muted">Focus sessions completed</p>
              <p className="font-serif text-2xl">{day.focusSessions} · {formatStudyTime(day.focusSeconds)}</p>
              <p className="mt-2 text-xs leading-relaxed text-muted">Activity measures visible, focused document pages on this device. Focus sessions are recorded separately.</p>
            </div>
          </div>
          <div className="min-w-0">
            <h3 className="mb-3 font-serif text-xl">Documents opened today</h3>
            <div className="mb-4 flex flex-wrap gap-2" aria-label="Filter by document format">
              {(["All", ...groups] as Filter[]).map((item) => <button type="button" key={item} aria-pressed={filter === item} onClick={() => setFilter(item)} className={`rounded-full border px-3 py-1.5 text-sm font-medium ${filter === item ? "border-forest bg-leaf text-forest-dark" : "hover:bg-parchment"}`}>{item}</button>)}
            </div>
            {filtered.length ? <ul className="divide-y rounded-xl border px-3">
              {filtered.map((doc) => <li className="flex items-center gap-3 py-3" key={doc.id}>
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-leaf text-forest-dark"><FileText size={18} aria-hidden /></span>
                <div className="min-w-0 flex-1"><Link className="block truncate text-sm font-semibold hover:underline" href={`/notes/${encodeURIComponent(doc.id)}`}>{doc.title}</Link><p className="truncate text-xs text-muted">{doc.subject} · {formatGroup(doc.format)}</p></div>
                <div className="shrink-0 text-right"><p className="text-sm font-semibold tabular-nums">{formatStudyTime(doc.seconds)}</p><p className="text-xs text-muted">{new Date(doc.lastOpened).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}</p></div>
              </li>)}
            </ul> : <p className="rounded-xl border border-dashed p-5 text-sm text-muted">No {filter === "All" ? "" : filter + " "}documents opened today.</p>}
          </div>
        </div>
      </dialog>
    </>
  );
}
