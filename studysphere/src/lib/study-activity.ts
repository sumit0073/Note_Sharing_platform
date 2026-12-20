/** Small, private, per-account browser metadata. No document content is stored. */
export type StudyDocument = { id: string; title: string; subject: string; format: string };
export type ReadingEntry = StudyDocument & { page: number; totalPages: number; lastOpened: number };
export type ActivityDocument = StudyDocument & { seconds: number; lastOpened: number };
export type StudyDay = { date: string; documents: ActivityDocument[]; focusSeconds: number; focusSessions: number };
export type FocusTimer = { durationMinutes: number; remainingSeconds: number; endsAt: number | null };
export type StudyState = { version: 1; history: ReadingEntry[]; day: StudyDay; timer: FocusTimer };

export const MAX_HISTORY = 40;
export const MAX_DAILY_DOCUMENTS = 80;
export const DEFAULT_MINUTES = 25;

export function localDateKey(now = Date.now()) {
  const d = new Date(now);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function emptyDay(now = Date.now()): StudyDay {
  return { date: localDateKey(now), documents: [], focusSeconds: 0, focusSessions: 0 };
}
export function initialStudyState(now = Date.now()): StudyState {
  return { version: 1, history: [], day: emptyDay(now), timer: { durationMinutes: DEFAULT_MINUTES, remainingSeconds: DEFAULT_MINUTES * 60, endsAt: null } };
}
const validText = (value: unknown, max: number): value is string => typeof value === "string" && value.length <= max;
function validDoc(value: unknown): value is StudyDocument {
  if (!value || typeof value !== "object") return false;
  const d = value as StudyDocument;
  return validText(d.id, 100) && d.id.length > 0 && validText(d.title, 300) && validText(d.subject, 150) && validText(d.format, 12);
}
function validNumber(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
}
function validReading(value: unknown): value is ReadingEntry {
  if (!validDoc(value)) return false;
  const d = value as ReadingEntry;
  return Number.isInteger(d.page) && Number.isInteger(d.totalPages) && validNumber(d.page, 1, 10000) && validNumber(d.totalPages, d.page, 10000) && validNumber(d.lastOpened, 0, Number.MAX_SAFE_INTEGER);
}
function validActivity(value: unknown): value is ActivityDocument {
  if (!validDoc(value)) return false;
  const d = value as ActivityDocument;
  return validNumber(d.seconds, 0, 86400) && validNumber(d.lastOpened, 0, Number.MAX_SAFE_INTEGER);
}

export function parseStudyState(raw: string, now = Date.now()): StudyState {
  const fallback = initialStudyState(now);
  if (!raw) return fallback;
  try {
    const input = JSON.parse(raw) as Partial<StudyState>;
    if (input.version !== 1) return fallback;
    const day = input.day?.date === localDateKey(now) && Array.isArray(input.day.documents) ? {
      date: input.day.date,
      documents: input.day.documents.filter(validActivity).slice(0, MAX_DAILY_DOCUMENTS),
      focusSeconds: validNumber(input.day.focusSeconds, 0, 86400) ? input.day.focusSeconds : 0,
      focusSessions: validNumber(input.day.focusSessions, 0, 1000) ? input.day.focusSessions : 0,
    } : fallback.day;
    const t = input.timer;
    const timer = t && Number.isInteger(t.durationMinutes) && validNumber(t.durationMinutes, 5, 60) && validNumber(t.remainingSeconds, 0, t.durationMinutes * 60) && (t.endsAt === null || validNumber(t.endsAt, 0, now + 60 * 60 * 1000)) ? t : fallback.timer;
    return { version: 1, history: Array.isArray(input.history) ? input.history.filter(validReading).sort((a, b) => b.lastOpened - a.lastOpened).slice(0, MAX_HISTORY) : [], day, timer };
  } catch {
    return fallback;
  }
}
export function withCurrentDay(state: StudyState, now = Date.now()) {
  return state.day.date === localDateKey(now) ? state : { ...state, day: emptyDay(now) };
}

export function updateReading(state: StudyState, document: StudyDocument, page: number, totalPages: number, now = Date.now()): StudyState {
  if (!validDoc(document) || !Number.isInteger(page) || !Number.isInteger(totalPages) || page < 1 || totalPages < page || totalPages > 10000) return state;
  return { ...state, history: [{ ...document, page, totalPages, lastOpened: now }, ...state.history.filter((item) => item.id !== document.id)].slice(0, MAX_HISTORY) };
}

export function updateDocumentActivity(state: StudyState, document: StudyDocument, seconds: number, now = Date.now()): StudyState {
  if (!validDoc(document)) return state;
  const current = withCurrentDay(state, now);
  const previous = current.day.documents.find((item) => item.id === document.id);
  const added = Number.isFinite(seconds) ? Math.min(30, Math.max(0, seconds)) : 0;
  return {
    ...current,
    day: { ...current.day, documents: [
      { ...document, seconds: Math.min(86400, (previous?.seconds ?? 0) + added), lastOpened: now },
      ...current.day.documents.filter((item) => item.id !== document.id),
    ].slice(0, MAX_DAILY_DOCUMENTS) },
  };
}

export function timerRemaining(timer: FocusTimer, now = Date.now()): number {
  return timer.endsAt === null ? Math.ceil(timer.remainingSeconds) : Math.max(0, Math.min(timer.durationMinutes * 60, Math.ceil((timer.endsAt - now) / 1000)));
}

/** Settle an expired timer only once, including when the dashboard is reopened. */
export function settleTimer(state: StudyState, now = Date.now()): StudyState {
  const current = withCurrentDay(state, now);
  const timer = current.timer;
  if (timer.endsAt === null || timer.endsAt > now) return current;
  const sameDay = localDateKey(timer.endsAt) === current.day.date;
  return {
    ...current,
    timer: { ...timer, remainingSeconds: 0, endsAt: null },
    day: sameDay ? { ...current.day, focusSeconds: Math.min(86400, current.day.focusSeconds + timer.durationMinutes * 60), focusSessions: Math.min(1000, current.day.focusSessions + 1) } : current.day,
  };
}

export type TimerAction = { type: "duration"; minutes: number } | { type: "start" } | { type: "pause" } | { type: "reset" };
export function changeTimer(state: StudyState, action: TimerAction, now = Date.now()): StudyState {
  const current = settleTimer(state, now);
  const t = current.timer;
  if (action.type === "duration") {
    if (t.endsAt !== null || (t.remainingSeconds > 0 && t.remainingSeconds < t.durationMinutes * 60)) return current;
    const minutes = Math.max(5, Math.min(60, Math.round(action.minutes)));
    if (!Number.isFinite(minutes)) return current;
    return { ...current, timer: { durationMinutes: minutes, remainingSeconds: minutes * 60, endsAt: null } };
  }
  if (action.type === "start" && t.endsAt === null) {
    const seconds = t.remainingSeconds > 0 ? t.remainingSeconds : t.durationMinutes * 60;
    return { ...current, timer: { ...t, remainingSeconds: seconds, endsAt: now + seconds * 1000 } };
  }
  if (action.type === "pause" && t.endsAt !== null) return { ...current, timer: { ...t, remainingSeconds: timerRemaining(t, now), endsAt: null } };
  if (action.type === "reset") return { ...current, timer: { ...t, remainingSeconds: t.durationMinutes * 60, endsAt: null } };
  return current;
}

/** Wall-clock hand position: top = 60, clockwise five-minute increments. */
export function clockMinutes(x: number, y: number): number {
  const angle = (Math.atan2(x, -y) + 2 * Math.PI) % (2 * Math.PI);
  const step = Math.round(angle * 12 / (2 * Math.PI)) % 12;
  return step === 0 ? 60 : step * 5;
}

export function formatGroup(format: string) {
  const f = format.toLowerCase();
  return f === "pdf" ? "PDF" : f === "docx" || f === "doc" ? "DOCX" : f === "pptx" || f === "ppt" ? "PPTX" : "Other";
}

export function formatStudyTime(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  return hours ? `${hours}h ${minutes % 60}m` : minutes ? `${minutes}m` : seconds > 0 ? "<1m" : "0m";
}
