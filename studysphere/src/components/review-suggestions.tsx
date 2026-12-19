"use client";
import { useSuggestions, SuggestionList } from "@/components/suggestion-list";
export function ReviewSuggestions() {
  const { items, action, error, loading } = useSuggestions("moderation=1");
  return (
    <>
      {error && (
        <p role="alert" className="text-terracotta">
          {error}
        </p>
      )}
      {loading ? (
        <p>Loading…</p>
      ) : (
        <SuggestionList items={items} action={action} moderation />
      )}
    </>
  );
}
