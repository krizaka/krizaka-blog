// The newsletter page of the built site, in a real browser (krizaka-internal#8120). The service is played here: no address is sent.
// Reads out/, which `npm run build` writes.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import { serveBuiltSite } from "../helpers/built-site.mjs";

const AXE = createRequire(import.meta.url).resolve("axe-core/axe.min.js");
const WINDOWS = [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
];
const PAGES = ["/fr/newsletter/", "/en/newsletter/"];
const ADDRESS = "reader@example.com";
const FIELD = 'input[name="email"]';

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

/** Opens `path` with a service that gives `answers` in turn, and hands `read` the page and what the service received. */
async function open(path, { viewport = WINDOWS[1], colorScheme = "light", answers = [] }, read) {
  const context = await browser.newContext({ serviceWorkers: "block", reducedMotion: "reduce", viewport, colorScheme });
  const received = [];
  try {
    await context.route("**/api/newsletter/subscribe", (route) => {
      received.push(route.request().postDataJSON());
      const answer = answers.shift();
      return answer ? route.fulfill({ contentType: "application/json", body: "{}", ...answer }) : route.abort();
    });
    const page = await context.newPage();
    await page.goto(`${site.base}${path}`, { waitUntil: "networkidle" });
    return await read(page, received);
  } finally {
    await context.close();
  }
}

const inView = (locator) =>
  locator.evaluate((element) => {
    const { top, bottom } = element.getBoundingClientRect();
    return top >= 0 && bottom <= innerHeight;
  });
const send = async (page, address) => {
  await page.fill(FIELD, address);
  await page.press(FIELD, "Enter");
};

test("the form is on the first screen, its field and its button on one line", async () => {
  for (const viewport of WINDOWS)
    for (const path of PAGES)
      await open(path, { viewport }, async (page) => {
        const where = `${path} at ${viewport.width}`;
        const button = page.locator("form button[type=submit]");
        assert.equal(await page.locator("form").count(), 1, where);
        for (const part of [page.locator(FIELD), button]) {
          assert.ok(await inView(part), `${where}: on the first screen`);
          assert.ok((await part.boundingBox()).height >= 44, `${where}: a target of 44 px`);
        }
        const [field, submit] = [await page.locator(FIELD).boundingBox(), await button.boundingBox()];
        assert.ok(Math.abs(field.y - submit.y) <= 1 && submit.x >= field.x + field.width, `${where}: side by side`);
        assert.ok((await page.locator("form").boundingBox()).width <= 480, `${where}: at most 30rem`);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), viewport.width, where);
      });
});

test("the field and the button each show the focus of the keyboard", async () => {
  const drawn = (locator) =>
    locator.evaluate((el) => {
      const own = getComputedStyle(el);
      const line = getComputedStyle(el.parentElement);
      return JSON.stringify([own.outlineStyle, own.boxShadow, line.borderBottomColor, line.boxShadow]);
    });
  for (const colorScheme of ["light", "dark"])
    await open("/fr/newsletter/", { colorScheme }, async (page) => {
      const field = page.locator(FIELD);
      const button = page.locator("form button[type=submit]");
      const [fieldBefore, buttonBefore] = [await drawn(field), await drawn(button)];
      await field.focus();
      await page.waitForTimeout(250); // the line changes colour in a transition
      assert.notEqual(await drawn(field), fieldBefore, `${colorScheme}: the field`);
      const frame = await field.evaluate((el) => getComputedStyle(el).outlineStyle);
      assert.equal(frame, "none", `${colorScheme}: the line shows it, not a frame`);
      await page.keyboard.press("Tab");
      await page.waitForTimeout(250);
      assert.ok(await button.evaluate((el) => el === document.activeElement));
      assert.notEqual(await drawn(button), buttonBefore, `${colorScheme}: the button`);
    });
});

test("the newsletter page passes axe in both themes", async () => {
  for (const colorScheme of ["light", "dark"])
    for (const viewport of WINDOWS)
      await open("/fr/newsletter/", { viewport, colorScheme }, async (page) => {
        await page.addScriptTag({ path: AXE });
        const found = await page.evaluate(async () =>
          (await globalThis.axe.run()).violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target}`)),
        );
        assert.deepEqual(found, [], `${colorScheme} at ${viewport.width}`);
      });
});

test("the field has a visible label and no placeholder", () =>
  open("/fr/newsletter/", {}, async (page) => {
    const field = page.getByLabel("Votre courriel");
    assert.equal(await field.getAttribute("name"), "email");
    assert.equal(await field.getAttribute("placeholder"), null);
    const label = await page.getByText("Votre courriel", { exact: true }).boundingBox();
    assert.ok(label.width > 40 && label.height > 10, "the label is drawn");
  }));

test("a wrong address is refused on the page", () =>
  open("/fr/newsletter/", {}, async (page, received) => {
    await send(page, "pas-une-adresse");
    const error = page.locator("form [role=alert]");
    assert.equal(await error.innerText(), "Entrez une adresse courriel valide.");
    const field = page.locator(FIELD);
    assert.equal(await field.getAttribute("aria-invalid"), "true");
    const named = (await field.getAttribute("aria-describedby")).split(" ");
    assert.ok(named.includes(await error.getAttribute("id")), "the error is tied to the field");
    assert.deepEqual(received, []);
  }));

test("an accepted address moves the focus to the status line", () =>
  open("/fr/newsletter/", { answers: [{ status: 202 }] }, async (page, received) => {
    await send(page, ADDRESS);
    const line = page.locator("main output");
    await line.waitFor();
    assert.match(await line.innerText(), /^Regardez votre boîte de réception\. .*reader@example\.com/);
    assert.ok(await line.evaluate((element) => element === document.activeElement), "the line has the focus");
    assert.equal(received.length, 1);
    assert.equal(received[0].email, ADDRESS);
    assert.equal(received[0].locale, "fr");
    assert.equal(received[0].website, "");
  }));

test("a refused request can be sent again", () =>
  open(
    "/fr/newsletter/",
    { answers: [{ status: 503, body: '{"error":"unavailable"}' }, undefined, { status: 202 }] },
    async (page, received) => {
      const said = page.locator("form [role=alert]");
      await send(page, ADDRESS);
      await said.filter({ hasText: "Les inscriptions sont fermées pour le moment." }).waitFor();
      await send(page, ADDRESS);
      await said.filter({ hasText: "Quelque chose n’a pas marché." }).waitFor();
      await send(page, ADDRESS);
      await page.locator("main output").waitFor();
      assert.equal(received.length, 3);
    },
  ));

test("the old anchor still leads to the form", () =>
  open("/fr/newsletter/#subscribe", {}, async (page) => {
    assert.ok(await inView(page.locator(FIELD)));
  }));
