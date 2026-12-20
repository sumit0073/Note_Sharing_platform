import { curtainFrames, CURTAIN_DURATION } from "@/lib/theme-curtain";
import { inkFrames, INK_DURATION, type InkPoint } from "@/lib/theme-ink";

export type ThemeAnimation = "curtain" | "veins";
export const THEME_ANIMATION_KEY = "studysphere-theme-animation";
export const DEFAULT_THEME_ANIMATION: ThemeAnimation = "curtain";

export function parseThemeAnimation(value: unknown): ThemeAnimation {
  return value === "veins" ? "veins" : DEFAULT_THEME_ANIMATION;
}

export function themeAnimationFrames(animation: ThemeAnimation, origin: InkPoint, width: number, height: number) {
  return animation === "veins"
    ? { duration: INK_DURATION, frames: inkFrames(origin, width, height) }
    : { duration: CURTAIN_DURATION, frames: curtainFrames(origin, width, height) };
}
