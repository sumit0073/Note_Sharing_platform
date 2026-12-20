"use client";
import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import type { PDFDocumentProxy } from "pdfjs-dist";
import {
  useSuggestions,
  SuggestionList,
  type Rect,
  type Suggestion,
} from "@/components/suggestion-list";
import "pdfjs-dist/web/pdf_viewer.css";
import { DocumentActivityTracker } from "@/components/document-activity-tracker";
export function Reader({
  id,
  viewerId,
  subject,
  title,
  url,
  initialPage,
  initialReview,
  initialSuggestion,
}: {
  id: string;
  viewerId: string;
  subject: string;
  title: string;
  url: string;
  initialPage: number;
  initialReview: boolean;
  initialSuggestion?: string;
}) {
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null),
    [page, setPage] = useState(initialPage),
    [zoom, setZoom] = useState(1),
    [review, setReview] = useState(initialReview),
    [area, setArea] = useState(false),
    [size, setSize] = useState({ w: 0, h: 0 }),
    [selection, setSelection] = useState<{
      rects: Rect[];
      quote: string;
    } | null>(null),
    [body, setBody] = useState(""),
    [kind, setKind] = useState("CORRECTION"),
    [err, setErr] = useState(""),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false),
    [active, setActive] = useState(initialSuggestion ?? "");
  const canvas = useRef<HTMLCanvasElement>(null),
    text = useRef<HTMLDivElement>(null),
    paper = useRef<HTMLDivElement>(null),
    drag = useRef<{ x: number; y: number } | null>(null),
    container = useRef<HTMLDivElement>(null);
  const { items, error, action } = useSuggestions(
    "noteId=" + encodeURIComponent(id),
  );
  useEffect(() => {
    let disposed = false;
    let destroy: (() => void) | undefined;
    (async () => {
      try {
        const lib = await import("pdfjs-dist");
        lib.GlobalWorkerOptions.workerSrc = new URL(
          "pdfjs-dist/build/pdf.worker.min.mjs",
          import.meta.url,
        ).toString();
        const task = lib.getDocument({
          url,
          isEvalSupported: false,
          enableXfa: false,
        });
        destroy = () => void task.destroy();
        const doc = await task.promise;
        if (disposed) return;
        setPdf(doc);
        setPage((p) => Math.min(doc.numPages, p));
        setLoading(false);
      } catch {
        if (!disposed) {
          setErr(
            "Unable to render this PDF. Use the original file link below.",
          );
          setLoading(false);
        }
      }
    })();
    return () => {
      disposed = true;
      destroy?.();
    };
  }, [url]);
  useEffect(() => {
    if (!pdf || !canvas.current || !text.current) return;
    let cancelled = false;
    let cancelRender: (() => void) | undefined;
    let cancelText: (() => void) | undefined;
    const c = canvas.current,
      t = text.current;
    (async () => {
      try {
        const lib = await import("pdfjs-dist");
        const p = await pdf.getPage(page);
        if (cancelled) return;
        const base = p.getViewport({ scale: 1 });
        const available = Math.max(
          280,
          (container.current?.clientWidth ?? 760) - 30,
        );
        const scale = Math.min(1.3, available / base.width) * zoom;
        const v = p.getViewport({ scale });
        setSize({ w: v.width, h: v.height });
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        c.width = Math.round(v.width * dpr);
        c.height = Math.round(v.height * dpr);
        c.style.width = v.width + "px";
        c.style.height = v.height + "px";
        t.replaceChildren();
        t.style.setProperty("--scale-factor", String(scale));
        t.style.setProperty("--total-scale-factor", String(scale));
        const rendering = p.render({
          canvas: c,
          viewport: v,
          transform: dpr === 1 ? undefined : [dpr, 0, 0, dpr, 0, 0],
        });
        cancelRender = () => rendering.cancel();
        await rendering.promise;
        if (cancelled) return;
        const layer = new lib.TextLayer({
          textContentSource: p.streamTextContent(),
          container: t,
          viewport: v,
        });
        cancelText = () => layer.cancel();
        await layer.render();
      } catch (e) {
        if (
          !cancelled &&
          !(e instanceof Error && e.name === "RenderingCancelledException")
        )
          setErr("Could not render page. Try another page.");
      }
    })();
    return () => {
      cancelled = true;
      cancelRender?.();
      cancelText?.();
    };
  }, [pdf, page, zoom, review]);
  const normal = useCallback((r: DOMRect): Rect | null => {
    const b = paper.current?.getBoundingClientRect();
    if (!b) return null;
    const x = Math.max(0, (r.left - b.left) / b.width),
      y = Math.max(0, (r.top - b.top) / b.height),
      right = Math.min(1, (r.right - b.left) / b.width),
      bottom = Math.min(1, (r.bottom - b.top) / b.height);
    return right > x && bottom > y
      ? { x, y, w: right - x, h: bottom - y }
      : null;
  }, []);
  function selectText() {
    if (!review || area) return;
    const s = window.getSelection();
    if (
      !s?.rangeCount ||
      !s.toString().trim() ||
      !text.current?.contains(s.anchorNode) ||
      !text.current?.contains(s.focusNode)
    )
      return;
    const rects = Array.from(s.getRangeAt(0).getClientRects())
      .map(normal)
      .filter((r): r is Rect => r !== null)
      .slice(0, 60);
    if (rects.length)
      setSelection({ rects, quote: s.toString().slice(0, 2000) });
  }
  function navigate(next: number) {
    setSelection(null);
    container.current?.scrollTo({top:0});
    setPage(Math.min(pdf?.numPages ?? 1, Math.max(1, Math.trunc(next))));
  }
  function jump(s: Suggestion) {
    setReview(true);
    navigate(s.page);
    setActive(s.id);
  }

  async function submit() {
    if (!selection || !body.trim()) return;
    setBusy(true);
    if (
      await action({
        action: "create",
        noteId: id,
        page,
        anchor: selection.rects,
        quote: selection.quote,
        body,
        kind,
      })
    ) {
      setSelection(null);
      setBody("");
      window.getSelection()?.removeAllRanges();
    }
    setBusy(false);
  }
  return (
    <section className="mx-auto max-w-[1600px] px-3 py-4">
      {pdf && <DocumentActivityTracker userId={viewerId} document={{ id, title, subject, format: "pdf" }} page={page} totalPages={pdf.numPages} />}
      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border bg-paper p-3">
        <Link href={`/notes/${id}`} className="text-sm text-forest">
          ← Details
        </Link>
        <h1 className="min-w-0 flex-1 truncate font-serif text-xl">{title}</h1>
        <div className="flex rounded-full bg-parchment p-1">
          {[false, true].map((v) => (
            <button
              key={String(v)}
              onClick={() => {
                setReview(v);
                setSelection(null);
                setArea(false);
              }}
              className={`rounded-full px-4 py-2 text-sm ${review === v ? "bg-forest text-white" : ""}`}
            >
              {v ? "Review" : "Read"}
            </button>
          ))}
        </div>
        <a
          className="rounded-full border px-3 py-2 text-sm"
          href={`/api/notes/${id}/download`}
        >
          Download
        </a>
      </div>
      <div
        className={`grid gap-4 ${review ? "lg:grid-cols-[minmax(0,1fr)_350px]" : ""}`}
      >
        <div className="min-w-0 overflow-hidden rounded-2xl border bg-parchment">
          <div ref={container} className="h-[65vh] overflow-auto p-3">
            <div className="flex w-max min-w-full justify-center">
              {loading && <p className="p-10">Loading document…</p>}
              {pdf && (
                <div
                  ref={paper}
                  className="relative shrink-0 bg-white shadow-lg"
                  style={{
                    width: size.w || undefined,
                    height: size.h || undefined,
                  }}
                  onMouseUp={selectText}
                >
                  <canvas ref={canvas} />
                  <div
                    ref={text}
                    className="textLayer"
                    style={{ width: size.w, height: size.h }}
                  />
                  {review &&
                    items
                      .filter((s) => s.page === page)
                      .flatMap((s) =>
                        s.anchor.map((r, i) => (
                          <button
                            key={s.id + i}
                            aria-label="Open highlighted suggestion"
                            title={s.body}
                            onClick={() => setActive(s.id)}
                            className={`absolute pointer-events-auto rounded-sm ${active === s.id ? "bg-amber-500/40 ring-2 ring-amber-600" : "bg-yellow-300/30"}`}
                            style={{
                              left: r.x * 100 + "%",
                              top: r.y * 100 + "%",
                              width: r.w * 100 + "%",
                              height: r.h * 100 + "%",
                              zIndex: 2,
                            }}
                          />
                        )),
                      )}
                  {selection?.rects.map((r, i) => (
                    <div
                      key={i}
                      className="pointer-events-none absolute z-10 bg-forest/25 ring-1 ring-forest"
                      style={{
                        left: r.x * 100 + "%",
                        top: r.y * 100 + "%",
                        width: r.w * 100 + "%",
                        height: r.h * 100 + "%",
                      }}
                    />
                  ))}
                  {review && area && (
                    <div
                      aria-label="Drag to select an area"
                      className="absolute inset-0 z-20 cursor-crosshair touch-none"
                      onPointerDown={(e) => {
                        e.currentTarget.setPointerCapture(e.pointerId);
                        drag.current = { x: e.clientX, y: e.clientY };
                      }}
                      onPointerUp={(e) => {
                        if (!drag.current) return;
                        const x = Math.min(drag.current.x, e.clientX),
                          y = Math.min(drag.current.y, e.clientY);
                        const r = normal(
                          new DOMRect(
                            x,
                            y,
                            Math.abs(drag.current.x - e.clientX),
                            Math.abs(drag.current.y - e.clientY),
                          ),
                        );
                        drag.current = null;
                        if (r) setSelection({ rects: [r], quote: "" });
                        setArea(false);
                      }}
                    />
                  )}
                </div>
              )}
            </div>
            {err && (
              <p role="alert" className="p-5 text-terracotta">
                {err}{" "}
                <a className="underline" href={url}>
                  Open file
                </a>
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 border-t bg-paper p-3">
            <button
              disabled={page <= 1}
              onClick={() => navigate(page - 1)}
              className="rounded-full border px-3 py-1 disabled:opacity-40"
            >
              ‹
            </button>
            <label className="text-sm">
              Page{" "}
              <input
                aria-label="Page number"
                type="number"
                min={1}
                max={pdf?.numPages ?? 1}
                value={page}
                onChange={(e) => navigate(Number(e.target.value) || 1)}
                className="w-16 rounded border p-1"
              />{" "}
              / {pdf?.numPages ?? "—"}
            </label>
            <button
              disabled={!pdf || page >= pdf.numPages}
              onClick={() => navigate(page + 1)}
              className="rounded-full border px-3 py-1 disabled:opacity-40"
            >
              ›
            </button>
            <button
              onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}
              className="rounded-full border px-3 py-1"
            >
              −
            </button>
            <span>{Math.round(zoom * 100)}%</span>
            <button
              onClick={() => setZoom((z) => Math.min(2.5, z + 0.25))}
              className="rounded-full border px-3 py-1"
            >
              +
            </button>
            <button
              onClick={() => setZoom(1)}
              className="rounded-full border px-3 py-1"
            >
              Fit
            </button>
            {review && (
              <button
                onClick={() => {
                  setArea((v) => !v);
                  setSelection(null);
                  container.current?.scrollTo({top:0});
                }}
                className={`rounded-full border px-3 py-1 ${area ? "bg-leaf" : ""}`}
              >
                Select area
              </button>
            )}
          </div>
        </div>
        {review && (
          <aside className="min-w-0 space-y-3">
            <h2 className="font-serif text-2xl">Review document</h2>
            <p className="text-sm text-muted">
              Select text or drag an area on the page to make a suggestion.
            </p>
            {selection && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void submit();
                }}
                className="rounded-xl border bg-paper p-4"
              >
                <h3 className="font-serif text-lg">
                  Suggest an improvement · Page {page}
                </h3>
                {selection.quote && (
                  <p className="my-2 rounded bg-parchment p-2 text-sm">
                    {selection.quote}
                  </p>
                )}
                <select
                  aria-label="Suggestion type"
                  value={kind}
                  onChange={(e) => setKind(e.target.value)}
                  className="my-2 w-full rounded-lg border p-2"
                >
                  {["CORRECTION", "IMPROVEMENT", "TYPO", "MISSING"].map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
                <textarea
                  required
                  minLength={5}
                  maxLength={2000}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Explain your suggested correction..."
                  className="w-full rounded-lg border p-2"
                />
                <button
                  disabled={busy || body.trim().length < 5}
                  className="mt-2 rounded-full bg-forest px-4 py-2 text-sm text-white disabled:opacity-40"
                >
                  Submit suggestion
                </button>
                <button
                  type="button"
                  onClick={() => setSelection(null)}
                  className="ml-2 text-sm"
                >
                  Cancel
                </button>
              </form>
            )}
            {error && (
              <p role="alert" className="text-terracotta">
                {error}
              </p>
            )}
            <div className="max-h-[75vh] overflow-auto">
              <SuggestionList
                items={items
                  .slice()
                  .sort(
                    (a, b) => Number(b.id === active) - Number(a.id === active),
                  )}
                action={action}
                onJump={jump}
              />
            </div>
          </aside>
        )}
      </div>
    </section>
  );
}
