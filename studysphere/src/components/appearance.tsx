"use client";
import { useState, useEffect } from "react";
const KEY = "studysphere-theme";
export function ThemeInitializer() {
  useEffect(() => {
    const theme = localStorage.getItem(KEY) ?? "system";
    document.documentElement.dataset.theme = theme;
  }, []);
  return null;
}
export function Appearance() {
  const [theme, setTheme] = useState("system");
  useEffect(() => {
    const timer = setTimeout(
      () => setTheme(localStorage.getItem(KEY) ?? "system"),
      0,
    );
    return () => clearTimeout(timer);
  }, []);
  return (
    <div>
      <h2 className="font-serif text-2xl">Appearance</h2>
      <p className="text-sm text-muted">Theme preference for this browser.</p>
      <div className="mt-3 flex gap-2">
        {["light", "dark", "system"].map((v) => (
          <button
            key={v}
            aria-pressed={theme === v}
            onClick={() => {
              setTheme(v);
              localStorage.setItem(KEY, v);
              document.documentElement.dataset.theme = v;
            }}
            className={`rounded-full border px-4 py-2 capitalize ${theme === v ? "bg-leaf text-forest-dark" : ""}`}
          >
            {v}
          </button>
        ))}
      </div>
    </div>
  );
}
