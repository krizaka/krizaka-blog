// The layout check was split into small functions (Sonar); a split must not drop a rule: the sr-only exemption of the
// content check was lost once, and a chart's hidden data table failed the build.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../scripts/check-layout.mjs", import.meta.url), "utf8");

test("the layout checks keep every rule", () => {
  assert.match(
    src,
    /LAYOUT_CHECKS = \[[^\]]*sidewaysScroll[^\]]*chromePastEdge[^\]]*contentPastEdge[^\]]*titleOverflow[^\]]*figureHead[^\]]*readingEdge/,
  );
  assert.match(src, /const visuallyHidden = /);
  assert.match(src, /scrolls\(e\) \|\| visuallyHidden\(e\)/);
});

test("the first screen links chapter 1 and the basics at 1440×900 and 360×780 (krizaka-internal#3600)", () => {
  assert.match(src, /FIRST_SCREENS = \[\s*\{ width: 1440, height: 900 \},\s*\{ width: 360, height: 780 \}/);
  assert.match(src, /const startLinksInFirstScreen = /);
  assert.match(src, /is not in the first screen/);
});
