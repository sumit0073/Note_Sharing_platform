"use client";
import { useEffect } from "react";
import { updateDocumentActivity, updateReading, type StudyDocument } from "@/lib/study-activity";
import { mutateStudy } from "./use-study-activity";

/** Measures visible, focused document-page time rather than off-site reading. */
export function DocumentActivityTracker({ userId, document: doc, page, totalPages }: {
  userId: string;
  document: StudyDocument;
  page?: number;
  totalPages?: number;
}) {
  const { id, title, subject, format } = doc;
  useEffect(() => {
    const entry = { id, title, subject, format };
    mutateStudy(userId, (state) => updateDocumentActivity(state, entry, 0));
    let active = document.visibilityState === "visible" && document.hasFocus();
    let last = Date.now();
    function flush() {
      const now = Date.now();
      if (active) {
        const seconds = Math.min(30, Math.max(0, (now - last) / 1000));
        if (seconds >= 0.1) mutateStudy(userId, (state) => updateDocumentActivity(state, entry, seconds, now), now);
      }
      last = now;
      active = document.visibilityState === "visible" && document.hasFocus();
    }
    function pageHide() { flush(); active = false; }
    const interval = window.setInterval(flush, 10000);
    document.addEventListener("visibilitychange", flush);
    window.addEventListener("focus", flush);
    window.addEventListener("blur", flush);
    window.addEventListener("pagehide", pageHide);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", flush);
      window.removeEventListener("focus", flush);
      window.removeEventListener("blur", flush);
      window.removeEventListener("pagehide", pageHide);
      flush();
    };
  }, [userId, id, title, subject, format]);
  useEffect(() => {
    if (page && totalPages) mutateStudy(userId, (state) => updateReading(state, { id, title, subject, format }, page, totalPages));
  }, [userId, id, title, subject, format, page, totalPages]);
  return null;
}
