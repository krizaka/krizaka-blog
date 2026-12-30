import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

// The blog wears the product register of @krizaka/ui (krizaka-internal#8119): one root, two faces, the theme of the system.
const read = (file) => readFileSync(file, "utf8");
const files = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return /\.(tsx|ts|css)$/.test(name) ? [path] : [];
  });
const ROOTS = ["app/components/SiteRoot.tsx", "app/global-not-found.tsx"];

test("every page has the product surface and the two faces of the family", () => {
  for (const root of ROOTS) {
    const html = /<html\b[\s\S]*?>\n/.exec(read(root))[0];
    assert.match(html, /data-surface="product"/, root);
    assert.doesNotMatch(html, /\bdark\b|\blight\b|brand-/, `${root}: no theme class, no brand class`);
  }
  const loaded = [...read("app/fonts.ts").matchAll(/web\/([\w-]+)\.woff2/g)].map((m) => m[1]);
  assert.deepEqual(loaded, ["atkinson-hyperlegible-next-latin-wght", "plus-jakarta-sans-latin-wght"]);
  for (const file of files("app")) {
    assert.doesNotMatch(read(file), /young[- ]serif|courier|next\/font\/google/i, file);
    assert.doesNotMatch(read(file), /<(html|body)\b[^>]*brand-[a-z]+/, file);
  }
  // The register gives the titles and the system's monospace their face: the blog sets neither.
  const rules = read("app/globals.css").replace(/\/\*[\s\S]*?\*\//g, "");
  assert.doesNotMatch(rules, /--kz-font-(display|mono):/);
});

test("the theme follows the system, and the browser's frame has the paper of the register", async () => {
  for (const root of ROOTS)
    assert.equal(read(root).match(/<Theme(Provider|Script) defaultMode="system"/g)?.length, 2, root);
  const { PAPER, INK } = await import("../lib/paper.ts");
  const css = read("node_modules/@krizaka/ui/dist/blocks.css");
  assert.ok(css.includes(`--kz-surface-0: light-dark(${PAPER.light}, ${PAPER.dark})`), "the paper is the library's");
  assert.ok(css.includes(`--kz-text-primary: light-dark(${INK.title}`), "the ink is the library's");
  assert.ok(css.includes(`--kz-text-secondary: light-dark(${INK.secondary}`), "the second ink is the library's");
});

test("an anchor lands under the bar: the window keeps its height, and only a title of a text adds to it, to be the one marked", () => {
  const css = read("app/globals.css");
  assert.match(css, /--kz-anchor-offset: 6rem;/);
  assert.match(css, /scroll-padding-top: var\(--kz-anchor-offset\);/);
  assert.deepEqual(css.match(/scroll-margin-top: [^;]+/g), [
    "scroll-margin-top: 0",
    "scroll-margin-top: max(0px, 15vh - var(--kz-anchor-offset) + 1px)",
  ]);
});
