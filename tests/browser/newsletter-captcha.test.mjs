// The newsletter form with its anti-robot check, in a real browser (krizaka-internal#8658). A build without a site key draws no check, so the
// form is bundled here with one; Cloudflare's script and the service are played: nothing leaves the machine.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { build } from "esbuild";
import { chromium } from "playwright";

const ROOT = join(import.meta.dirname, "..", "..");
const ORIGIN = "http://blog.test";
const FIELD = 'input[name="email"]';
const ENTRY = `
  import { createRoot } from "react-dom/client";
  import { I18nProvider } from "@/app/components/I18nProvider";
  import { SubscribeForm } from "@/app/components/newsletter/SubscribeForm";
  import messages from "@/messages/fr.json";
  createRoot(document.getElementById("root")).render(
    <I18nProvider locale="fr" messages={messages}><SubscribeForm id="t" place={document.body.dataset.place} /></I18nProvider>,
  );`;
/* What Cloudflare's script offers; the test answers in its place. */
const TURNSTILE = `globalThis.turnstile = { render: (el, o) => { globalThis.check = o; return "1"; }, remove: () => {} };`;

let browser;
let script;

before(async () => {
  const { outputFiles } = await build({
    stdin: { contents: ENTRY, loader: "tsx", resolveDir: ROOT },
    bundle: true,
    write: false,
    format: "iife",
    jsx: "automatic",
    tsconfig: join(ROOT, "tsconfig.json"),
    define: {
      "process.env.NEXT_PUBLIC_ABUSE_CAPTCHA_SITE_KEY": '"test-key"',
      "process.env.NODE_ENV": '"production"',
      "process.env": "{}",
    },
  });
  script = outputFiles[0].text;
  browser = await chromium.launch();
});

after(() => browser?.close());

/** Opens the form of `place`; `read` gets the page, the scripts asked of Cloudflare and what the service received. */
async function open(place, { blocked = false } = {}, read) {
  const page = await browser.newPage();
  const asked = [];
  const received = [];
  try {
    await page.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.hostname === "challenges.cloudflare.com") {
        asked.push(url.pathname);
        return blocked ? route.abort() : route.fulfill({ contentType: "text/javascript", body: TURNSTILE });
      }
      if (url.pathname === "/api/newsletter/subscribe") {
        received.push(route.request().postDataJSON());
        return route.fulfill({ status: 202, contentType: "application/json", body: "{}" });
      }
      if (url.pathname === "/form.js") return route.fulfill({ contentType: "text/javascript", body: script });
      const body = `<!doctype html><html lang="fr"><title>t</title><body data-place="${place}"><div id="root"></div><script src="/form.js"></script>`;
      return route.fulfill({ contentType: "text/html", body });
    });
    await page.goto(ORIGIN);
    await page.waitForSelector(FIELD);
    return await read(page, asked, received);
  } finally {
    await page.close();
  }
}

test("on the first screen the check loads with the focus, never with the page", () =>
  open("page", {}, async (page, asked) => {
    await page.waitForTimeout(500);
    assert.deepEqual(asked, []);
    await page.focus(FIELD);
    await page.waitForFunction(() => globalThis.check);
    assert.equal(asked.length, 1);
  }));

test("at the end of a text the check loads when the form is seen", () =>
  open("text", {}, async (page, asked) => {
    await page.waitForFunction(() => globalThis.check);
    assert.equal(asked.length, 1);
  }));

test("a form sent before the token waits for it, then sends once, without an error", () =>
  open("page", {}, async (page, _asked, received) => {
    await page.fill(FIELD, "reader@example.com");
    await page.press(FIELD, "Enter");
    await page.waitForFunction(() => globalThis.check);
    await page.waitForTimeout(300);
    assert.deepEqual(received, [], "nothing leaves without a token");
    assert.equal(await page.locator("[role=alert]").count(), 0, "no error while it waits");
    await page.evaluate(() => globalThis.check.callback("token-1"));
    await page.waitForSelector("output");
    assert.equal(received.length, 1);
    assert.equal(received[0].captchaToken, "token-1");
  }));

test("a check that cannot load says so, and the form can be sent again", () =>
  open("page", { blocked: true }, async (page, asked, received) => {
    const { captcha } = JSON.parse(readFileSync(join(ROOT, "messages/fr.json"), "utf8")).subscribe.errors;
    await page.fill(FIELD, "reader@example.com");
    await page.press(FIELD, "Enter");
    await page.locator("[role=alert]", { hasText: captcha }).waitFor();
    await page.waitForFunction(() => !document.querySelector("form button[type=submit]").disabled);
    assert.deepEqual(received, []);
    assert.equal(asked.length, 2, "a new check is asked for at once");
  }));

test("the box of the check stands clear of the words above only when Cloudflare needs the reader", () =>
  open("page", {}, async (page) => {
    await page.focus(FIELD);
    await page.waitForFunction(() => globalThis.check);
    const box = page.locator("form fieldset");
    assert.equal(await box.getAttribute("data-shown"), null);
    await page.evaluate(() => globalThis.check["before-interactive-callback"]());
    assert.equal(await box.getAttribute("data-shown"), "");
  }));
