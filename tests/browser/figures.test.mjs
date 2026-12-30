// The figures of the texts on the built site, in a real browser (krizaka-internal#8123). Reads out/, which `npm run build` writes.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import { mapPool } from "../../lib/pool.mjs";
import { serveBuiltSite } from "../helpers/built-site.mjs";

const AXE = createRequire(import.meta.url).resolve("axe-core/axe.min.js");
const BLOCK = /<(?:Pipeline|Compare|Split|Numbers|Steps|Layers|Rails|Note|CodeTabs|RunConsole|RunCases)\b/g;
/** The eight chapters that hold the most blocks made of words, and the one that shows a run's figures. */
const RUN = "two-agent-teams-on-the-same-files";
const FULLEST = readdirSync("content/chapters")
  .filter((name) => name.endsWith(".fr.mdx"))
  .map((name) => ({
    slug: name.replace(".fr.mdx", ""),
    blocks: readFileSync(`content/chapters/${name}`, "utf8").match(BLOCK)?.length ?? 0,
  }))
  .sort((a, b) => b.blocks - a.blocks)
  .map(({ slug }) => slug)
  .filter((slug, i) => i < 8 || slug === RUN);
/** Every page, in both languages, that sets a table in a frame. */
const FRAMED_TABLES = readdirSync("content/chapters")
  .filter((name) => /<(?:Compare|RunCases)\b/.test(readFileSync(`content/chapters/${name}`, "utf8")))
  .map((name) => name.match(/^(.+)\.(en|fr)\.mdx$/))
  .map(([, slug, locale]) => `/${locale}/story/${slug}/`);

let site;
let browser;

before(async () => {
  site = await serveBuiltSite();
  browser = await chromium.launch();
});

after(async () => {
  await browser?.close();
  site?.close();
});

/** What axe refuses on a page, and what makes the page or one of its figures scroll sideways, but code and a box the keyboard reaches; a
    table in a frame has no such pass: on a phone its words wrap. */
async function problemsOf({ path, width, theme }) {
  const context = await browser.newContext({
    serviceWorkers: "block",
    reducedMotion: "reduce",
    colorScheme: theme,
    viewport: { width, height: 900 },
  });
  try {
    await context.addInitScript((name) => localStorage.setItem("kz-theme", name), theme);
    const page = await context.newPage();
    await page.goto(`${site.base}${path}`);
    await page.addScriptTag({ path: AXE });
    const found = await page.evaluate(async () => {
      const root = document.documentElement;
      const wide = root.scrollWidth > root.clientWidth ? [`the page is ${root.scrollWidth} px wide`] : [];
      const cut = [...document.querySelectorAll(".bl-frame, .bl-frame :not(pre, pre *)")]
        .filter((el) => el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== "inline")
        .filter((el) => !el.closest(".bl-code") && !el.querySelector("pre"))
        .filter((el) => el.closest(".bl-table") || !el.closest('[tabindex="0"]'))
        .map((el) => `${el.tagName} « ${el.textContent.slice(0, 40)} » scrolls`);
      const { violations } = await globalThis.axe.run();
      return [...wide, ...cut, ...violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target}`))];
    });
    return found.map((problem) => `${path} ${theme} @${width}: ${problem}`);
  } finally {
    await context.close();
  }
}

test("the word figures pass axe and hold in a phone", async () => {
  const views = FULLEST.flatMap((slug) =>
    [320, 1280].flatMap((width) => ["light", "dark"].map((theme) => ({ path: `/fr/story/${slug}/`, width, theme }))),
  );
  assert.equal(views.length, 36);
  assert.deepEqual((await mapPool(views, 4, problemsOf)).flat(), []);
});

test("a table in a frame holds in the narrowest phone, in both languages", async () => {
  assert.ok(FRAMED_TABLES.some((path) => path.includes(RUN)) && FRAMED_TABLES.length > 10);
  const page = await browser.newPage({ viewport: { width: 320, height: 900 } });
  try {
    const wide = [];
    for (const path of FRAMED_TABLES) {
      await page.goto(`${site.base}${path}`);
      const boxes = await page.locator(".bl-frame .bl-table").evaluateAll((all) =>
        all.flatMap((box) =>
          [box, ...box.querySelectorAll("th, td")].map((el) => ({
            needs: el.scrollWidth,
            has: el.clientWidth,
            name: el.ariaLabel ?? el.textContent,
          })),
        ),
      );
      assert.ok(boxes.length > 0, `${path} has no table in a frame`);
      for (const { needs, has, name } of boxes)
        if (needs > has) wide.push(`${path} « ${name} »: ${needs} px in ${has} px`);
    }
    assert.deepEqual(wide, []);
  } finally {
    await page.close();
  }
});

test("a numbered list shows its numbers, and a table never cuts a word", async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  try {
    await page.goto(`${site.base}/fr/story/building-with-agents/`);
    const marks = await page
      .locator(".bl-prose ol:not([class])")
      .evaluateAll((lists) => lists.map((list) => getComputedStyle(list).listStyleType));
    assert.ok(marks.length > 0 && marks.every((mark) => mark === "decimal"), marks.join(", "));
    const wraps = await page
      .locator(".bl-prose td")
      .evaluateAll((cells) => cells.map((cell) => getComputedStyle(cell).overflowWrap));
    assert.ok(wraps.length > 0 && !wraps.includes("anywhere"));
  } finally {
    await page.close();
  }
});

test("long tab names slide in their own row, never the page", async () => {
  const page = await browser.newPage({ viewport: { width: 360, height: 800 } });
  try {
    await page.goto(`${site.base}/fr/story/how-the-interface-is-built/`);
    const [seen, wide] = await page.evaluate(() => {
      const root = document.documentElement;
      return [root.clientWidth, root.scrollWidth];
    });
    assert.equal(wide, seen);
  } finally {
    await page.close();
  }
});
