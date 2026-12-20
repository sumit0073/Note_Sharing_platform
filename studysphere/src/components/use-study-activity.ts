"use client";
import { useCallback, useMemo, useSyncExternalStore } from "react";
import { parseStudyState, type StudyState } from "@/lib/study-activity";

const key = (userId: string) => "studysphere:study:v1:" + userId;
const eventName = "studysphere:study:change";
const memory = new Map<string, string>();

export function readStudyRaw(userId: string): string {
  try { return window.localStorage.getItem(key(userId)) ?? memory.get(userId) ?? ""; }
  catch { return memory.get(userId) ?? ""; }
}

export function mutateStudy(userId: string, update: (state: StudyState) => StudyState, now = Date.now()) {
  if (!userId || typeof window === "undefined") return;
  const raw = JSON.stringify(update(parseStudyState(readStudyRaw(userId), now)));
  if (raw === readStudyRaw(userId)) return;
  memory.set(userId, raw);
  try { window.localStorage.setItem(key(userId), raw); } catch { /* temporary per-tab fallback */ }
  window.dispatchEvent(new CustomEvent(eventName, { detail: userId }));
}
export function useStudyState(userId: string) {
  const subscribe = useCallback((notify: () => void) => {
    const local = (event: Event) => { if ((event as CustomEvent).detail === userId) notify(); };
    const cross = (event: StorageEvent) => { if (event.key === key(userId) || event.key === null) { memory.delete(userId); notify(); } };
    window.addEventListener(eventName, local);
    window.addEventListener("storage", cross);
    return () => { window.removeEventListener(eventName, local); window.removeEventListener("storage", cross); };
  }, [userId]);
  const snapshot = useCallback(() => readStudyRaw(userId), [userId]);
  const raw = useSyncExternalStore(subscribe, snapshot, () => "");
  return useMemo(() => parseStudyState(raw), [raw]);
}
