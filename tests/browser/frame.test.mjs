// The frame of the blog on the built site, in a real browser (krizaka-internal#8119): the theme, the bar, the footer and the 404.
// Reads out/, which `npm run build` writes.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { CODE_NAMES } from "@krizaka/org";
import { chromium } from "playwright";
import { OUT, serveBuiltSite } from "../helpers/built-site.mjs";

const AXE = createRequire(import.meta.url).resolve("axe-core/axe.min.js");
const PHONE = { width: 360, height: 780 };
const DESKTOP = { width: 1280, height: 900 };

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
  const context = await browser.newContext({
    serviceWorkers: "block",
    reducedMotion: "reduce",
    viewport: DESKTOP,
    ...options,
  });
  try {
    const page = await context.newPage();
    await page.goto(`${site.base}${path}`);
    return await read(page);
  } finally {
    await context.close();
  }
}

/** The page is light when its paper is; a colour that is still changing is left to arrive. */
const isLight = (page) =>
  page.evaluate(async () => {
    await Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {})));
    const [red] = getComputedStyle(document.body)
      .backgroundColor.match(/[\d.]+/g)
      .map(Number);
    return red > 128;
  });

test("the first visit follows the system", async () => {
  for (const path of ["/fr/", "/fr/nulle-part/"]) {
    assert.equal(await open(path, { colorScheme: "light" }, isLight), true, `${path}: light`);
    assert.equal(await open(path, { colorScheme: "dark" }, isLight), false, `${path}: dark`);
  }
});

test("a chosen theme is kept", async () => {
  await open("/fr/", { colorScheme: "light" }, async (page) => {
    // From the system's light, the first press chooses dark.
    const button = page.getByRole("button", { name: "Thème" });
    await button.click();
    await page.locator('button[data-mode="dark"]').waitFor();
    assert.equal(await isLight(page), false, "dark was chosen");
    // The next page never paints the other theme: its root is dark before the body exists.
    await page.addInitScript(() => {
      new MutationObserver((_, watch) => {
        if (!document.body) return;
        window.lightAtFirst = document.documentElement.classList.contains("light");
        watch.disconnect();
      }).observe(document, { childList: true, subtree: true });
    });
    await page.goto(`${site.base}/fr/about/`);
    assert.equal(await page.evaluate(() => window.lightAtFirst), false, "no flash of the light theme");
    assert.equal(await isLight(page), false, "the next page is dark");
  });
});

test("the bar holds three links, the theme and the language", async () => {
  await open("/fr/", {}, async (page) => {
    const bar = page.locator(".kz-site-bar");
    const words = async (role) =>
      (await bar.getByRole(role).all()).reduce(
        async (all, el) => [...(await all), (await el.getAttribute("aria-label")) ?? (await el.innerText())],
        [],
      );
    assert.deepEqual(await words("link"), ["Blogue Krizaka, accueil", "Les chapitres", "Les bases", "Infolettre"]);
    assert.match(await bar.getByRole("link").first().innerText(), /^\s*Blogue\s*$/);
    const buttons = await words("button");
    assert.equal(buttons.length, 2);
    assert.match(buttons.join(), /Thème.*Langue/);
    await bar.getByRole("button", { name: /Langue/ }).click();
    assert.equal(await bar.locator('a[href="/en/"]').count(), 1, "the other language");
  });
});

test("the phone menu works from the keyboard", async () => {
  await open("/fr/", { viewport: PHONE }, async (page) => {
    const menu = page.getByRole("button", { name: "Ouvrir le menu" });
    await menu.focus();
    await page.keyboard.press("Enter");
    const reached = [];
    for (let i = 0; i < 3; i++) {
      await page.keyboard.press("Tab");
      reached.push(await page.evaluate(() => document.activeElement.textContent.trim()));
    }
    assert.deepEqual(reached, ["Les chapitres", "Les bases", "Infolettre"]);
    await page.keyboard.press("Escape");
    assert.equal(await page.evaluate(() => document.activeElement.getAttribute("aria-label")), "Ouvrir le menu");
    assert.equal(await page.evaluate(() => document.activeElement.getAttribute("aria-expanded")), "false");
  });
});

test("the 404 speaks the language of the address", async () => {
  const seen = (page) =>
    page.evaluate(() => ({
      lang: document.documentElement.lang,
      titles: [...document.querySelectorAll("h1")].filter((h) => h.checkVisibility()).map((h) => h.textContent),
      homes: [...document.querySelectorAll("main a")]
        .filter((a) => a.checkVisibility())
        .map((a) => a.getAttribute("href")),
    }));
  const french = { lang: "fr", titles: ["Page introuvable."], homes: ["/fr/"] };
  const english = { lang: "en", titles: ["Page not found."], homes: ["/en/"] };
  assert.deepEqual(await open("/fr/nulle-part/", { locale: "en-US" }, seen), french);
  assert.deepEqual(await open("/en/nowhere/", { locale: "fr-CA" }, seen), english);
  assert.deepEqual(await open("/nowhere/", { locale: "fr-CA" }, seen), french, "else the browser's language");
  const both = await open("/nowhere/", { javaScriptEnabled: false }, seen);
  assert.deepEqual(both.titles, ["Page not found.", "Page introuvable."], "without script, one after the other");
});

test("the settings of the family stay on the server", () => {
  const scripts = readdirSync(join(OUT, "_next"), { recursive: true }).filter((f) => f.endsWith(".js"));
  assert.ok(scripts.length > 0);
  const names = Object.keys(CODE_NAMES);
  assert.ok(names.length > 0);
  for (const script of scripts) {
    const code = readFileSync(join(OUT, "_next", script), "utf8");
    for (const name of names) assert.ok(!code.includes(name), `${script} holds the code name ${name}`);
  }
});

test("an anchor lands under the bar", async () => {
  for (const viewport of [DESKTOP, PHONE])
    await open("/fr/about/", { viewport }, async (page) => {
      if (viewport === PHONE) await page.getByRole("button", { name: "Ouvrir le menu" }).click();
      await page.locator(".kz-site-bar").getByRole("link", { name: "Les bases" }).click();
      await page.waitForURL("**/fr/#bases");
      const at = () =>
        page.evaluate(() => ({
          bar: document.querySelector(".kz-site-bar").getBoundingClientRect().bottom,
          title: document.querySelector("#bases").getBoundingClientRect().top,
          window: innerHeight,
        }));
      await page.waitForFunction(() => document.querySelector("#bases")?.getBoundingClientRect().top < innerHeight);
      const { bar, title, window } = await at();
      assert.ok(title >= bar && title < window, `title at ${title}, bar to ${bar}, window ${window}`);
    });
});

test("the frame passes axe in both themes", async () => {
  const FRAMES = { "/fr/": [".kz-site-bar", "footer"], "/fr/nulle-part/": [".kz-site-bar", "main", "footer"] };
  for (const [path, include] of Object.entries(FRAMES))
    for (const colorScheme of ["light", "dark"])
      for (const viewport of [PHONE, DESKTOP]) {
        const found = await open(path, { colorScheme, viewport }, async (page) => {
          await page.addScriptTag({ path: AXE });
          return page.evaluate(
            async (parts) =>
              (await window.axe.run({ include: parts.map((p) => [p]) })).violations.map(
                (v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 140)).join(" | ")}`,
              ),
            include,
          );
        });
        assert.deepEqual(found, [], `${path} ${colorScheme} ${viewport.width}`);
      }
});
