"use client";
import { useEffect } from "react";
import { mutateStudy, readStudyRaw } from "@/components/use-study-activity";
import { updateReading, type StudyDocument } from "@/lib/study-activity";
export function PreviewSeed({ userId, documents }: { userId: string; documents: StudyDocument[] }) {
  useEffect(() => {
    if (readStudyRaw(userId)) return;
    mutateStudy(userId, (state) => {
      const now = Date.now();
      const history = updateReading(updateReading(state, documents[1], 4, 12, now - 300000), documents[0], 8, 12, now - 60000);
      return { ...history, day: { ...history.day, documents: documents.map((doc, i) => ({ ...doc, seconds: [1280, 740, 420, 200][i], lastOpened: now - i * 120000 })), focusSessions: 1, focusSeconds: 1500 } };
    });
  }, [userId, documents]);
  return null;
}
