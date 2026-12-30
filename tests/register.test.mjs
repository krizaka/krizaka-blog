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

test("no file imports a notebook entry", () => {
  const NOTEBOOK =
    /@krizaka\/ui\/(chapter|story\.css|stage-banner|comparison-table|sketch|terminal-replay|stat|number-ticker|card-grid|link-card|specimen-tag)"|\bFamilyFooter\b/;
  for (const file of ["app", "lib", "content/sketches"].flatMap(files)) assert.doesNotMatch(read(file), NOTEBOOK, file);
});

test("no style of the notebook is left", () => {
  const css = read("app/globals.css").replace(/\/\*[\s\S]*?\*\//g, "");
  assert.doesNotMatch(css, /bl-fig\b|counter-(reset|increment)|--kz-paper/, "no figure number, no margin rule");
  assert.doesNotMatch(css, /text-transform:\s*uppercase|letter-spacing:\s*0?\.0[2-9]em/, "no tracked capitals");
  assert.doesNotMatch(css, /backdrop-filter:\s*blur\([1-9]/, "no frosted backdrop");
  assert.doesNotMatch(css, /border-radius:\s*(1\d|[2-9]\d|999)px/, "no pill, no radius of its own");
  assert.match(css, /font-variant-numeric: var\(--kz-figures/, "a table's figures line up");
  // Every class of ours has a user: a style that lost its figure goes with it.
  const code = [...files("app"), ...files("lib")]
    .filter((file) => !file.endsWith(".css"))
    .map(read)
    .join("\n");
  const orphans = new Set(
    [...css.matchAll(/\.(bl-[a-z0-9-]+)/g)].map((m) => m[1]).filter((name) => !code.includes(name)),
  );
  assert.deepEqual([...orphans], []);
});
