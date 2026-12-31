// A chapter and a basic on the built site, in a real browser (krizaka-internal#8122). Reads out/, which `npm run build` writes.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import { serveBuiltSite } from "../helpers/built-site.mjs";

const AXE = createRequire(import.meta.url).resolve("axe-core/axe.min.js");
const DESK = { width: 1280, height: 800 };
const DESKS = [{ width: 1024, height: 800 }, DESK, { width: 1440, height: 900 }];
const PHONE = { width: 390, height: 844 };
const LANGUAGES = ["fr", "en"];
const CHAPTER = "story/we-moved-the-factory-in-three-days/";
const BASIC = "basics/anatomy-of-an-ai-prompt/";
const PAGES = LANGUAGES.flatMap((l) => [`/${l}/${CHAPTER}`, `/${l}/${BASIC}`]);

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

/** Opens `path` in a fresh browser profile and hands the page to `read`. */
async function open(path, options, read) {
  const context = await browser.newContext({ serviceWorkers: "block", reducedMotion: "reduce", ...options });
  try {
    const page = await context.newPage();
    await page.goto(`${site.base}${path}`);
    await page.evaluate(() => document.fonts.ready);
    return await read(page);
  } finally {
    await context.close();
  }
}

/** Where the parts of the page stand, from the top of the document. */
const boxes = (page) =>
  page.evaluate(() => {
    const box = (selector) => {
      const r = document.querySelector(selector).getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top + scrollY, bottom: r.bottom + scrollY };
    };
    return {
      title: box("h1"),
      head: box(".bl-reading-head"),
      cover: box("img.bl-cover"),
      text: box("article.bl-article"),
      first: box("article.bl-article p"),
      contents: box(".kz-toc"),
    };
  });

test("the contents stand on the left of the text", async () => {
  for (const path of PAGES)
    for (const viewport of DESKS) {
      const { title, text, contents } = await open(path, { viewport }, boxes);
      const where = `${path} @${viewport.width}`;
      assert.ok(Math.abs(contents.left - title.left) <= 1, `${where}: the contents at ${contents.left}`);
      assert.ok(contents.right < text.left, `${where}: they end at ${contents.right}, the text starts at ${text.left}`);
      assert.ok(Math.abs(contents.top - text.top) < 40, `${where}: they start together`);
    }
});

test("on a large screen the words keep to 38rem, and a table takes the room beside them", async () => {
  for (const viewport of DESKS) {
    const { words, tables, room, wide } = await open(`/fr/${BASIC}`, { viewport }, (page) =>
      page.evaluate(() => {
        const widths = (selector) =>
          [...document.querySelectorAll(selector)].map((el) => Math.round(el.getBoundingClientRect().width));
        return {
          words: widths(".bl-prose > :is(p, h2, h3, ul, ol, blockquote)"),
          tables: widths(".bl-prose > .bl-table"),
          room: widths(".kz-toc-main")[0],
          wide: document.documentElement.scrollWidth,
        };
      }),
    );
    assert.ok(Math.max(...words) <= 608, `${viewport.width}: words ${Math.max(...words)} px wide`);
    assert.ok(
      tables.length > 0 && tables.every((w) => w === Math.min(room, 768)),
      `${viewport.width}: tables ${tables}, room ${room}`,
    );
    assert.equal(wide, viewport.width);
  }
});

test("the signature of a chapter stands under its text", async () => {
  for (const viewport of [...DESKS, PHONE])
    await open(`/fr/${CHAPTER}`, { viewport }, async (page) => {
      const { text } = await boxes(page);
      const { x } = await page.locator(".bl-sign").boundingBox();
      assert.ok(Math.abs(x - text.left) <= 1, `${viewport.width}: the signature at ${x}, the text at ${text.left}`);
    });
});

test("a phone keeps the contents in a row above the text", async () => {
  for (const path of PAGES) {
    const { text, contents } = await open(path, { viewport: PHONE }, boxes);
    assert.ok(
      contents.bottom <= text.top,
      `${path}: the row ends at ${contents.bottom}, the text starts at ${text.top}`,
    );
  }
});

test("a phone reads the text without a sideways scroll", async () => {
  for (const path of PAGES)
    await open(path, { viewport: PHONE }, async (page) => {
      const { first } = await boxes(page);
      assert.ok(first.top < 2 * PHONE.height, `${path}: the text starts at ${Math.round(first.top)} px`);
      const wide = await page.evaluate(() => document.documentElement.scrollWidth);
      assert.equal(wide, PHONE.width, path);
    });
});

test("a line of text holds 60 to 80 characters", async () => {
  for (const path of PAGES) {
    const { size, perLine } = await open(path, { viewport: DESK }, (page) =>
      page.evaluate(() => {
        const texts = [...document.querySelectorAll(".bl-prose > p")].filter((p) => p.textContent.length > 300);
        const range = document.createRange();
        const lines = texts.map((p) => {
          range.selectNodeContents(p);
          const height = parseFloat(getComputedStyle(p).lineHeight);
          return Math.round(range.getBoundingClientRect().height / height);
        });
        const sum = (list) => list.reduce((a, b) => a + b, 0);
        return {
          size: getComputedStyle(texts[0]).fontSize,
          // The last line of a paragraph is half full, on average.
          perLine: sum(texts.map((p) => p.textContent.length)) / (sum(lines) - texts.length / 2),
        };
      }),
    );
    assert.equal(size, "18px", path);
    assert.ok(perLine >= 60 && perLine <= 80, `${path}: ${perLine.toFixed(1)} characters a line`);
  }
});

test("the contents mark the title being read", async () => {
  for (const viewport of [DESK, { width: 1440, height: 1200 }, PHONE])
    await open(PAGES[0], { viewport }, async (page) => {
      const links = page.locator(".kz-toc a");
      const count = await links.count();
      const bar = await page.locator(".kz-site-bar").evaluate((el) => el.getBoundingClientRect().bottom);
      for (const i of [1, Math.floor(count / 2), count - 1]) {
        const link = links.nth(i);
        await link.click();
        const id = (await link.getAttribute("href")).slice(1);
        await page.waitForFunction(
          (x) => Math.abs(scrollY - (window.last ?? -1)) < 1 || ((window.last = scrollY), !x),
          id,
        );
        await page.waitForTimeout(150); // the observer answers after the scroll
        const top = await page.locator(`[id="${id}"]`).evaluate((el) => el.getBoundingClientRect().top);
        assert.ok(top >= bar && top < viewport.height / 2, `${viewport.width}: « ${id} » at ${Math.round(top)} px`);
        const current = await page.locator(".kz-toc a[aria-current]").evaluateAll((all) => all.map((a) => a.hash));
        assert.deepEqual(current.map(decodeURIComponent), [`#${id}`], `${viewport.width}: the title marked`);
      }
    });
});

test("a chapter leads to its neighbours", async () => {
  for (const language of LANGUAGES) {
    const chapters = await open(`/${language}/`, {}, (page) =>
      page.evaluate(async (l) => {
        const manifest = await (await fetch("/offline-manifest.json")).json();
        return manifest.chapters[l].map((c) => c.url);
      }, language),
    );
    const order = [];
    for (let at = `/${language}/story/why-krizaka/`; at;) {
      const pager = await open(at, {}, (page) =>
        page.locator("main nav a[rel]").evaluateAll((all) => all.map((a) => [a.rel, a.getAttribute("href")])),
      );
      const { prev, next } = Object.fromEntries(pager);
      assert.equal(prev, order.at(-1), at);
      assert.equal(pager.length, [prev, next].filter(Boolean).length, at);
      order.push(at);
      at = next;
    }
    assert.deepEqual([...order].sort(), [...chapters].sort(), `${language}: every chapter, once`);
  }
});

test("the cover stands between the head and the text", async () => {
  for (const path of PAGES)
    for (const viewport of [PHONE, DESK])
      await open(path, { viewport }, async (page) => {
        const { title, head, cover, text } = await boxes(page);
        const where = `${path} @${viewport.width}`;
        assert.equal(await page.locator("img.bl-cover").count(), 1, where);
        assert.ok(cover.top >= head.bottom - 1 && cover.bottom <= text.top, where);
        assert.ok(Math.abs(cover.left - title.left) <= 1, `${where}: on the left edge`);
        assert.ok(cover.right - cover.left <= 960, `${where}: at most 60rem`);
        const alt = await page.locator("img.bl-cover").getAttribute("alt");
        assert.ok(alt.length > 20, `${where}: ${alt}`);
      });
});

test("the reading page passes axe in both themes", async () => {
  for (const path of PAGES)
    for (const theme of ["light", "dark"])
      for (const viewport of [PHONE, DESK]) {
        const found = await open(path, { viewport, colorScheme: theme }, async (page) => {
          await page.evaluate((x) => localStorage.setItem("kz-theme", x), theme);
          await page.reload();
          await page.addScriptTag({ path: AXE });
          return page.evaluate(async () =>
            (await globalThis.axe.run()).violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target}`)),
          );
        });
        assert.deepEqual(found, [], `${path} ${theme} @${viewport.width}`);
      }
});

test("a table of a text is named by its columns", async () => {
  const page = await browser.newPage();
  try {
    await page.goto(`${site.base}/en/story/how-the-interface-is-built/`);
    const named = await page
      .locator(".bl-prose > .bl-table")
      .evaluateAll((tables) =>
        tables.map((table) => [
          table.getAttribute("aria-label"),
          [...table.querySelectorAll("thead th")].map((cell) => cell.textContent.trim()).join(", "),
        ]),
      );
    assert.ok(named.length > 3);
    for (const [name, columns] of named) assert.equal(name, columns);
  } finally {
    await page.close();
  }
});
