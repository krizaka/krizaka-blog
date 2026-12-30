// The figures of the texts on the built site, in a real browser (krizaka-internal#8123, #8124). Reads out/, which `npm run build` writes.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import { mapPool } from "../../lib/pool.mjs";
import { serveBuiltSite } from "../helpers/built-site.mjs";

const AXE = createRequire(import.meta.url).resolve("axe-core/axe.min.js");
const MACHINE = "/en/story/let-me-show-you-the-machine/";
/** The chapter that shows a run's figures. */
const RUN = "two-agent-teams-on-the-same-files";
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

/** What axe refuses on a page, and what makes the page or one of its figures scroll sideways, but code, a box or a row of tabs the
    keyboard moves in and a chart (it holds its words for screen readers in one pixel); a table in a frame has no such pass: on a phone
    its words wrap. */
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
        .filter((el) => !el.closest(".bl-code, .kzc") && !el.querySelector("pre"))
        .filter((el) => el.closest(".bl-table") || !el.closest('[tabindex="0"], [role="tablist"]'))
        .map((el) => `${el.tagName} « ${el.textContent.slice(0, 40)} » scrolls`);
      const { violations } = await globalThis.axe.run();
      return [...wide, ...cut, ...violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target}`))];
    });
    return found.map((problem) => `${path} ${theme} @${width}: ${problem}`);
  } finally {
    await context.close();
  }
}

/** Every text of the site, at its two widths and in its two themes: how many pages are open at once is bounded. */
const VIEWS = ["en", "fr"].flatMap((locale) =>
  Object.entries({ chapters: "story", posts: "basics" }).flatMap(([dir, section]) =>
    readdirSync(`content/${dir}`)
      .filter((name) => name.endsWith(`.${locale}.mdx`))
      .flatMap((name) =>
        [320, 1280].flatMap((width) =>
          ["light", "dark"].map((theme) => ({
            path: `/${locale}/${section}/${name.replace(`.${locale}.mdx`, "")}/`,
            width,
            theme,
          })),
        ),
      ),
  ),
);

test("every chapter passes axe with its figures", async () => {
  assert.ok(VIEWS.length >= 352, `${VIEWS.length} views`);
  assert.deepEqual((await mapPool(VIEWS, 4, problemsOf)).flat(), []);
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

test("the interactive figures work from the keyboard", async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const press = async (locator, key = "Enter") => {
    await locator.focus();
    await page.keyboard.press(key);
  };
  const frame = (text) => page.locator(".bl-frame", { has: page.locator("figcaption", { hasText: text }) });
  const says = async (figure, words) => assert.match(await figure.locator("output:visible").first().innerText(), words);
  try {
    await page.goto(`${site.base}${MACHINE}`, { waitUntil: "networkidle" });
    const buttons = await page
      .locator(".bl-frame button.h-11, .bl-frame button.min-h-11")
      .evaluateAll((all) => all.filter((button) => button.offsetParent).map((button) => button.offsetHeight));
    assert.ok(buttons.length > 5 && buttons.every((height) => height >= 44), buttons.join(", "));

    const train = page.locator(".bl-frame", { has: page.getByRole("button", { name: "Restart" }) });
    await press(train.getByRole("button", { name: "Restart" }));
    await says(train, /^1 \//);
    await press(train.getByRole("button", { name: "Next beat" }));
    await says(train, /^2 \//);
    await press(train.getByRole("button", { name: "Previous beat" }));
    await says(train, /^1 \//);

    const board = page.locator(".bl-frame", { has: page.locator("button[aria-pressed].min-h-11") });
    const facts = board.locator("button[aria-pressed]");
    await press(facts);
    assert.equal(await facts.getAttribute("aria-pressed"), "true");
    assert.notEqual(await board.locator("output").innerText(), "");

    const tour = page.locator(".bl-frame", { has: page.locator('.bl-codetabs [role="tab"]') }).last();
    const seen = new Set();
    for (const tab of await tour.getByRole("tab").all()) {
      await press(tab);
      for (const screen of await tour.locator("button[aria-pressed]:visible").all()) {
        await press(screen, "Space");
        seen.add(await tour.locator("output:visible").innerText());
      }
    }
    assert.equal(seen.size, 17, "every screen of the cockpit is reached");

    const zoom = page.locator(".bl-frame", { has: page.getByRole("button", { name: /Floricel$/ }) }).first();
    const figure = await zoom.elementHandle();
    const level = () => figure.$eval("output", (output) => output.innerText);
    for (const deeper of ["Floricel", "API", "Bookings"]) {
      const names = page.getByRole("button", { name: new RegExp(`${deeper}$`) });
      await press(names.first());
      assert.equal(
        await figure.$eval("output", (output) => document.activeElement === output),
        true,
        "the focus follows",
      );
    }
    assert.match(await level(), /^C4/);
  } finally {
    await page.close();
  }
});

test("nothing moves under reduced motion", async () => {
  const context = await browser.newContext({ reducedMotion: "reduce", viewport: { width: 1280, height: 900 } });
  try {
    const page = await context.newPage();
    await page.goto(`${site.base}${MACHINE}`, { waitUntil: "networkidle" });
    const train = page.locator(".bl-frame", { has: page.getByRole("button", { name: "Restart" }) });
    await train.scrollIntoViewIfNeeded();
    const said = () => train.locator("output").innerText();
    const before = await said();
    await page.waitForTimeout(2500); // longer than one beat: a figure that played by itself would have moved
    assert.equal(await said(), before, "nothing plays before it is asked");
    await train.getByRole("button", { name: "Restart" }).click();
    await train.getByRole("button", { name: "Next beat" }).click();
    // Under the setting a change is cut to a hundredth of a millisecond: what lasts longer would be seen.
    const moving = await page.evaluate(
      () => document.getAnimations().filter((a) => a.effect.getComputedTiming().activeDuration > 1).length,
    );
    assert.equal(moving, 0);
  } finally {
    await context.close();
  }
});
