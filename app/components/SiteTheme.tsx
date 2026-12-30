"use client";

import { useTheme } from "@krizaka/ui/theme";
import { PAPER } from "@/lib/paper";

type Scheme = keyof typeof PAPER;
type Mode = ReturnType<typeof useTheme>["mode"];
const SCHEMES = Object.keys(PAPER) as Scheme[];

/** When the browser reads a scheme's colour: with the system, or always and never once the reader chose with the button. */
function mediaOf(scheme: Scheme, mode: Mode): string {
  if (mode === "system") return `(prefers-color-scheme: ${scheme})`;
  return mode === scheme ? "all" : "not all";
}

/** The browser's own frame (`theme-color`) on the theme shown: one value per theme. React lifts the two tags into the head. */
export function ThemeColor() {
  const { mode } = useTheme();
  return SCHEMES.map((scheme) => (
    <meta key={scheme} name="theme-color" content={PAPER[scheme]} media={mediaOf(scheme, mode)} />
  ));
}
