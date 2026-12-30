// The home, the basics, About and the offline page on the built site, in a real browser (krizaka-internal#8121).
// Reads out/, which `npm run build` writes.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import { keepChapters } from "../../scripts/keep-chapters.mjs";
import { serveBuiltSite } from "../helpers/built-site.mjs";

const AXE = createRequire(import.meta.url).resolve("axe-core/axe.min.js");
const HOMES = ["/fr/", "/en/"];
const PAGES = ["", "basics/", "about/", "offline/"].flatMap((path) => HOMES.map((home) => home + path));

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
    return await read(page);
  } finally {
    await context.close();
  }
}

test("the latest chapter opens the home with its cover and every other is one dated row", async () => {
  for (const home of HOMES) {
    const seen = await open(home, {}, (page) =>
      page.evaluate(async () => {
        const at = (id, what) => [...document.querySelectorAll(`section[aria-labelledby="${id}"] ${what}`)];
        const path = (a) => new URL(a.href).pathname;
        const manifest = await (await fetch("/offline-manifest.json")).json();
        return {
          published: manifest.chapters[document.documentElement.lang].map((c) => c.url),
          latest: at("dernier", "a").map(path),
          covers: at("dernier", "img[alt]").map((img) => img.alt.length > 20),
          rows: at("chapitres", "li").map((li) => ({
            path: path(li.querySelector("h4 a")),
            date: li.querySelector("time").dateTime,
            month: li.closest("ul").getAttribute("aria-labelledby"),
          })),
        };
      }),
    );
    assert.equal(seen.latest.length, 1, home);
    assert.deepEqual(seen.covers, [true], `${home}: the cover and its words`);
    const dates = seen.rows.map((r) => r.date);
    assert.deepEqual(dates, [...dates].sort().reverse(), `${home}: the latest first`);
    for (const { date, month } of seen.rows) assert.equal(month, `mois-${date.slice(0, 7)}`);
    const shown = [...seen.latest, ...seen.rows.map((r) => r.path)];
    assert.deepEqual([...shown].sort(), [...seen.published].sort(), `${home}: every chapter, once`);
  }
});

test("the home has one cover, the latest chapter's", async () => {
  for (const home of HOMES) assert.equal(await open(home, {}, (page) => page.locator("main img").count()), 1, home);
});

test("the first chapter is in the first screen of a phone", async () => {
  for (const home of HOMES) {
    const box = await open(home, { viewport: { width: 390, height: 844 } }, async (page) => {
      await page.evaluate(() => document.fonts.ready);
      return page.locator('section[aria-labelledby="dernier"] h3').boundingBox();
    });
    assert.ok(box.y + box.height <= 844, `${home}: the title ends at ${Math.round(box.y + box.height)} px`);
  }
});

test("the headings go down one level at a time", async () => {
  for (const path of PAGES) {
    const levels = await open(path, {}, (page) =>
      page.evaluate(() => [...document.querySelectorAll("h1, h2, h3, h4, h5, h6")].map((h) => Number(h.tagName[1]))),
    );
    assert.equal(levels.filter((level) => level === 1).length, 1, `${path}: one h1`);
    levels.forEach((level, i) => assert.ok(level <= (levels[i - 1] ?? 0) + 1, `${path}: ${levels.join(" ")}`));
  }
});

test("the home has no e-mail field", async () => {
  for (const home of HOMES)
    await open(home, {}, async (page) => {
      assert.equal(await page.locator("main input").count(), 0);
      const letter = page.locator('section[aria-labelledby="infolettre"] a');
      assert.deepEqual(await letter.evaluateAll((all) => all.map((a) => a.getAttribute("href"))), [
        `${home}newsletter/`,
      ]);
    });
});

test("saved chapters are listed, open and can be removed", () =>
  open("/fr/", { serviceWorkers: "allow" }, async (page) => {
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload(); // the worker now controls the page
    const kept = await page.evaluate(async () => {
      const manifest = await (await fetch("/offline-manifest.json")).json();
      return manifest.chapters.fr.slice(0, 2).map((c) => c.url);
    });
    await keepChapters(page, kept);
    await page.context().setOffline(true);
    await page.goto(`${site.base}/fr/offline/`);
    const rows = page.locator("main li");
    await rows.nth(1).waitFor();
    assert.equal(await rows.count(), 2);

    const title = await rows.first().getByRole("link").innerText();
    await rows.first().getByRole("link").click();
    await page.getByRole("heading", { level: 1, name: title }).waitFor();

    await page.goto(`${site.base}/fr/offline/`);
    await rows.first().getByRole("button", { name: "Retirer de ce navigateur" }).click();
    await rows.nth(1).waitFor({ state: "detached" });
    assert.equal(await rows.count(), 1);
  }));

test("home, basics, About and offline pass axe", async () => {
  for (const path of PAGES)
    for (const colorScheme of ["light", "dark"])
      for (const width of [320, 390, 768, 1440]) {
        const found = await open(path, { colorScheme, viewport: { width, height: 900 } }, async (page) => {
          await page.addScriptTag({ path: AXE });
          return page.evaluate(async () => {
            const { violations } = await window.axe.run();
            const root = document.documentElement;
            const wide = root.scrollWidth > root.clientWidth ? [`${root.scrollWidth} px wide`] : [];
            return [
              ...wide,
              ...violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 140)).join(" | ")}`),
            ];
          });
        });
        assert.deepEqual(found, [], `${path} ${colorScheme} ${width}`);
      }
});
