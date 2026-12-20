"use client";

import { Moon, Sun } from "lucide-react";
import { flushSync } from "react-dom";
import { useEffect, useState, useSyncExternalStore } from "react";
import { THEME_KEY, parseTheme, resolveTheme, type ThemePreference, type ResolvedTheme, type InkPoint } from "@/lib/theme-ink";
import { DEFAULT_THEME_ANIMATION, THEME_ANIMATION_KEY, parseThemeAnimation, themeAnimationFrames, type ThemeAnimation } from "@/lib/theme-animation";

const CHANGE = "studysphere:theme-change";
const DARK_QUERY = "(prefers-color-scheme: dark)";
let memoryTheme: ThemePreference = "system";
let memoryAnimation: ThemeAnimation = DEFAULT_THEME_ANIMATION;
let running = false;

function preference(): ThemePreference {
  try { return parseTheme(localStorage.getItem(THEME_KEY) ?? memoryTheme); }
  catch { return memoryTheme; }
}
function animationPreference(): ThemeAnimation {
  try { return parseThemeAnimation(localStorage.getItem(THEME_ANIMATION_KEY) ?? memoryAnimation); }
  catch { return memoryAnimation; }
}
function applyThemeAnimation(animation: ThemeAnimation) {
  memoryAnimation = animation;
  try { localStorage.setItem(THEME_ANIMATION_KEY, animation); } catch { /* Keep the session preference. */ }
  window.dispatchEvent(new Event(CHANGE));
}
function actualTheme(): ResolvedTheme {
  return resolveTheme(preference(), window.matchMedia(DARK_QUERY).matches);
}
function applyTheme(theme: ThemePreference) {
  memoryTheme = theme;
  try { localStorage.setItem(THEME_KEY, theme); } catch { /* Keep browser-session preference if storage is blocked. */ }
  document.documentElement.dataset.theme = theme;
  window.dispatchEvent(new Event(CHANGE));
}
function subscribe(callback: () => void) {
  const media = window.matchMedia(DARK_QUERY);
  const storage = (event: StorageEvent) => {
    if (event.key === THEME_KEY || event.key === null) {
      memoryTheme = parseTheme(event.newValue);
      document.documentElement.dataset.theme = preference();
    } else if (event.key !== THEME_ANIMATION_KEY) return;
    if (event.key === THEME_ANIMATION_KEY || event.key === null) {
      memoryAnimation = parseThemeAnimation(event.newValue);
    }
    callback();
  };
  window.addEventListener(CHANGE, callback);
  window.addEventListener("storage", storage);
  media.addEventListener("change", callback);
  return () => {
    window.removeEventListener(CHANGE, callback);
    window.removeEventListener("storage", storage);
    media.removeEventListener("change", callback);
  };
}
export function ThemeInitializer() {
  useEffect(() => {
    document.documentElement.dataset.theme = preference();
    // Also synchronize pages without a mounted Appearance control.
    return subscribe(() => {});
  }, []);
  return null;
}

function commitTheme(theme: ResolvedTheme) {
  flushSync(() => applyTheme(theme));
}

/** Native snapshots reveal the real page; the older-browser fallback is an ink overlay. */
async function animateTheme(theme: ResolvedTheme, origin: InkPoint) {
  if (running) return;
  const root = document.documentElement;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      !CSS.supports("clip-path", 'path("M0 0 L1 0 L1 1 Z")')) {
    commitTheme(theme);
    return;
  }
  running = true;
  const { frames, duration } = themeAnimationFrames(animationPreference(), origin, root.clientWidth || window.innerWidth, window.innerHeight);
  let committed = false;
  const commit = () => {
    if (!committed) {
      commitTheme(theme);
      committed = true;
    }
  };
  try {
    if (typeof document.startViewTransition === "function") {
      const style = document.createElement("style");
      style.dataset.studyInk = "true";
      style.textContent = `@keyframes study-ink-wave {${frames.map((frame) => `${(frame.offset * 100).toFixed(5)}% {clip-path:${frame.clipPath}}`).join("")}}`;
      root.dataset.inkDirection = theme;
      root.style.setProperty("--study-ink-duration", `${duration}ms`);
      document.head.appendChild(style);
      try {
        const transition = document.startViewTransition(commit);
        // An interrupted transition may reject ready/finished. The theme must still change.
        void transition.ready.catch(() => {});
        await transition.finished;
        commit();
        return;
      } catch { /* Fall through only if the snapshot transition could not apply the change. */ }
      finally {
        style.remove();
        delete root.dataset.inkDirection;
        root.style.removeProperty("--study-ink-duration");
      }
    }
    if (!committed && typeof Element.prototype.animate === "function") {
      const overlay = document.createElement("div");
      overlay.className = "study-ink-fallback";
      overlay.setAttribute("aria-hidden", "true");
      const reverse = theme === "light";
      overlay.style.clipPath = frames[reverse ? frames.length - 1 : 0].clipPath;
      document.body.appendChild(overlay);
      try {
        if (reverse) commit();
        const wave = overlay.animate(frames, {
          duration,
          easing: "linear",
          fill: "both",
          direction: reverse ? "reverse" : "normal",
        });
        await wave.finished;
        if (!reverse) {
          commit();
          await overlay.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, fill: "forwards" }).finished;
        }
      } finally { overlay.remove(); }
    }
  } catch { /* A browser or navigation interruption must never prevent switching. */ }
  finally {
    commit();
    running = false;
  }
}

export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, actualTheme, () => "light" as ResolvedTheme);
  const [busy, setBusy] = useState(false);
  const target = theme === "dark" ? "light" : "dark";
  return (
    <button
      type="button"
      aria-label={`Switch to ${target} mode`}
      title={`Switch to ${target} mode`}
      disabled={busy}
      aria-busy={busy}
      onClick={async (event) => {
        const rect = event.currentTarget.getBoundingClientRect();
        setBusy(true);
        try { await animateTheme(target, { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }); }
        finally { setBusy(false); }
      }}
      className="relative inline-flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-line text-ink transition-colors hover:bg-parchment focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest disabled:cursor-wait"
    >
      <Sun aria-hidden="true" size={19} className={`absolute transition-[transform,opacity] duration-300 motion-reduce:transition-none ${theme === "dark" ? "scale-0 -rotate-90 opacity-0" : "scale-100 rotate-0 opacity-100"}`} />
      <Moon aria-hidden="true" size={19} className={`absolute transition-[transform,opacity] duration-300 motion-reduce:transition-none ${theme === "dark" ? "scale-100 rotate-0 opacity-100" : "scale-0 rotate-90 opacity-0"}`} />
    </button>
  );
}

export function Appearance() {
  const theme = useSyncExternalStore(subscribe, preference, () => "system" as ThemePreference);
  const animation = useSyncExternalStore(subscribe, animationPreference, () => DEFAULT_THEME_ANIMATION);
  return (
    <div>
      <h2 className="font-serif text-2xl">Appearance</h2>
      <p className="text-sm text-muted">Theme and animation preferences are saved in this browser.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {(["light", "dark", "system"] as const).map((v) => (
          <button
            key={v}
            aria-pressed={theme === v}
            onClick={() => applyTheme(v)}
            className={`rounded-full border px-4 py-2 capitalize ${theme === v ? "bg-leaf text-forest-dark" : ""}`}
          >
            {v}
          </button>
        ))}
      </div>
      <fieldset className="mt-6 min-w-0">
        <legend className="font-medium">Theme transition animation</legend>
        <p className="mt-1 text-sm text-muted">Choose how the page changes when you use the theme button.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {([
            { value: "curtain", title: "Curtain", description: "An organic wave sweeps across the page." },
            { value: "veins", title: "Branching veins", description: "Thin tendrils spread and merge." },
          ] as const).map((option) => (
            <label
              key={option.value}
              className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors hover:bg-parchment focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-forest ${animation === option.value ? "border-forest bg-leaf" : "bg-paper"}`}
            >
              <input
                type="radio"
                name="theme-animation"
                value={option.value}
                checked={animation === option.value}
                onChange={() => applyThemeAnimation(option.value)}
                className="mt-1 size-4 shrink-0 accent-forest"
              />
              <span className="min-w-0">
                <span className="block font-medium text-ink">{option.title}</span>
                <span className="mt-0.5 block text-sm text-muted">{option.description}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}
