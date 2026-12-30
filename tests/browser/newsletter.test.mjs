// The newsletter page of the built site, in a real browser (krizaka-internal#8120). The service is played here: no address is sent.
// Reads out/, which `npm run build` writes.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import { serveBuiltSite } from "../helpers/built-site.mjs";

const WINDOWS = [
  { width: 360, height: 780 },
  { width: 1280, height: 900 },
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
async function open(path, { viewport = WINDOWS[1], answers = [] }, read) {
  const context = await browser.newContext({ serviceWorkers: "block", reducedMotion: "reduce", viewport });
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

test("the first screen has no e-mail field", async () => {
  for (const viewport of WINDOWS)
    for (const path of PAGES)
      await open(path, { viewport }, async (page) => {
        const { y } = await page.locator(FIELD).boundingBox();
        assert.ok(y > viewport.height, `${path} at ${viewport.width}: the field is at ${y}`);
        const link = page.locator("main .kz-hero a");
        assert.equal(await link.count(), 1, "the head has one link");
        await link.click();
        await page.waitForFunction((s) => document.querySelector(s).getBoundingClientRect().top < innerHeight, FIELD);
        assert.ok(await inView(page.locator(FIELD)), `${path} at ${viewport.width}: the link leads to the form`);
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
    const line = page.locator("main p[role=status]");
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
      await page.locator("main p[role=status]").waitFor();
      assert.equal(received.length, 3);
    },
  ));

test("the old anchor still leads to the form", () =>
  open("/fr/newsletter/#subscribe", {}, async (page) => {
    assert.ok(await inView(page.locator(FIELD)));
  }));
