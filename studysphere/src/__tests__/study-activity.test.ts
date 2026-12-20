import { describe, expect, it } from "vitest";
import { changeTimer, clockMinutes, formatGroup, formatStudyTime, initialStudyState, localDateKey, MAX_HISTORY, parseStudyState, settleTimer, timerRemaining, updateDocumentActivity, updateReading } from "@/lib/study-activity";

const now = new Date(2026, 11, 20, 12, 0, 0).getTime();
const doc = { id: "doc1", title: "Compiler design", subject: "Computer Science", format: "pdf" };
describe("local study dashboard", () => {
  it("records and updates actual page positions without duplicating entries", () => {
    let state = updateReading(initialStudyState(now), doc, 2, 12, now);
    state = updateReading(state, doc, 8, 12, now + 1000);
    expect(state.history).toEqual([{ ...doc, page: 8, totalPages: 12, lastOpened: now + 1000 }]);
    expect(updateReading(state, doc, 13, 12, now)).toBe(state);
  });
  it("bounds reading history and ignores invalid local data", () => {
    let state = initialStudyState(now);
    for (let i = 0; i < 100; i++) state = updateReading(state, { ...doc, id: String(i) }, 1, 2, now + i);
    expect(state.history).toHaveLength(MAX_HISTORY);
    expect(state.history[0].id).toBe("99");
    expect(parseStudyState("not JSON", now)).toEqual(initialStudyState(now));
    expect(parseStudyState(JSON.stringify({ version: 1, history: [{ ...doc, page: -1, totalPages: 5 }] }), now).history).toEqual([]);
  });
  it("adds visible document time and resets activity on a new local day without deleting reading history", () => {
    let state = updateReading(initialStudyState(now), doc, 2, 12, now);
    state = updateDocumentActivity(state, doc, 10, now);
    state = updateDocumentActivity(state, doc, 300, now + 30000);
    expect(state.day.documents[0].seconds).toBe(40);
    const tomorrow = new Date(2026, 11, 21, 12).getTime();
    const restored = parseStudyState(JSON.stringify(state), tomorrow);
    expect(restored.day.date).toBe(localDateKey(tomorrow));
    expect(restored.day.documents).toEqual([]);
    expect(restored.history[0].page).toBe(2);
  });
  it("runs using a deadline, pauses, resumes, and settles exactly once", () => {
    let state = changeTimer(initialStudyState(now), { type: "duration", minutes: 7 }, now);
    state = changeTimer(state, { type: "start" }, now);
    expect(timerRemaining(state.timer, now + 60_000)).toBe(360);
    state = changeTimer(state, { type: "pause" }, now + 60_000);
    expect(timerRemaining(state.timer, now + 90_000)).toBe(360);
    expect(changeTimer(state, { type: "duration", minutes: 30 }, now + 100_000)).toEqual(state);
    state = changeTimer(state, { type: "start" }, now + 120_000);
    const serialized = parseStudyState(JSON.stringify(state), now + 240_000);
    expect(timerRemaining(serialized.timer, now + 240_000)).toBe(240);
    state = settleTimer(serialized, now + 480_000);
    expect(state.timer.remainingSeconds).toBe(0);
    expect(state.day.focusSessions).toBe(1);
    expect(state.day.focusSeconds).toBe(420);
    expect(settleTimer(state, now + 600_000)).toEqual(state);
    expect(changeTimer(state, { type: "reset" }, now + 600_000).timer.remainingSeconds).toBe(420);
  });
  it("does not count yesterday's completed timer toward today's focus", () => {
    const state = changeTimer(initialStudyState(now), { type: "start" }, now);
    expect(settleTimer(state, new Date(2026, 11, 21, 12).getTime()).day.focusSessions).toBe(0);
  });
  it("snaps the dial to five-minute increments and allows custom minutes", () => {
    expect([clockMinutes(0, -1), clockMinutes(1, 0), clockMinutes(0, 1), clockMinutes(-1, 0)]).toEqual([60, 15, 30, 45]);
    expect(changeTimer(initialStudyState(now), { type: "duration", minutes: 13 }, now).timer.durationMinutes).toBe(13);
    expect(changeTimer(initialStudyState(now), { type: "duration", minutes: 100 }, now).timer.durationMinutes).toBe(60);
    expect(changeTimer(initialStudyState(now), { type: "duration", minutes: -5 }, now).timer.durationMinutes).toBe(5);
  });
  it("groups formats and formats durations", () => {
    expect(["PDF", "doc", "pptx", "txt"].map(formatGroup)).toEqual(["PDF", "DOCX", "PPTX", "Other"]);
    expect([0, 20, 60, 3601].map(formatStudyTime)).toEqual(["0m", "<1m", "1m", "1h 0m"]);
  });
});
