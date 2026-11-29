import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Sonar S7764: the global object is `globalThis`, never `window` (krizaka-internal#5303).
const FILES = [
  "app/components/SiteTheme.tsx",
  "app/components/engage/ShareBar.tsx",
  "app/components/newsletter/CaptchaWidget.tsx",
  "app/components/pages/CardLoop.tsx",
  "app/components/pages/ClipPlayer.tsx",
  "app/components/pages/Train.tsx",
  "scripts/check-vitals.mjs",
];

for (const file of FILES) {
  test(`${file} reaches the global object through globalThis`, () => {
    const source = readFileSync(file, "utf8");
    assert.doesNotMatch(source, /(?<![.\w])window\.(matchMedia|setTimeout|clearTimeout|prompt|turnstile|__vitals)\b/);
  });
}
