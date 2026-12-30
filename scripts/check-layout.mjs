#!/usr/bin/env node
/* The layout the reader sees, in a real browser (Playwright, Chromium): at 1750, 1366, 390 and 360 px the bar and the page's h1
   stay inside the window (nothing cut at the right edge, no sideways scroll), and the bar's links show a focus ring only to
   the keyboard (:focus-visible): none on load, none after a click, one ring (no double ring) after Tab.
   Usage: node scripts/check-layout.mjs --base http://localhost:3000 [--path /posts/<slug>/ …] [--posts out] [--concurrency 6] */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";

import { iconOffsets, iconProblems } from "../lib/icon-centre.mjs";
import { mapPool } from "../lib/pool.mjs";
import { isRedirectStub } from "../lib/retired-core.mjs";

const args = process.argv.slice(2);
const base = (args[args.indexOf("--base") + 1] || "http://localhost:3000").replace(/\/$/, "");
const paths = ["/en/", "/fr/"];
args.forEach((a, i) => a === "--path" && paths.push(args[i + 1]));
/* --posts <out dir>: every post and every chapter the build wrote, in both languages (out/en/basics/<slug>/, out/fr/story/<slug>/…),
   minus the redirect stubs: they leave at once for another page (check-meta checks them), krizaka-internal#4029. */
const isLayoutPage = (file) => existsSync(file) && !isRedirectStub(readFileSync(file, "utf8"));
const postsDir = args.includes("--posts") ? args[args.indexOf("--posts") + 1] : undefined;
if (postsDir) {
  for (const prefix of ["en/", "fr/"])
    for (const section of ["basics", "story"]) {
      const dir = join(postsDir, prefix, section);
      if (existsSync(dir))
        for (const slug of readdirSync(dir))
          if (isLayoutPage(join(dir, slug, "index.html"))) paths.push(`/${prefix}${section}/${slug}/`);
    }
}
const concurrencyArg = args.indexOf("--concurrency");
const concurrency = concurrencyArg >= 0 ? Number(args[concurrencyArg + 1]) : 6;
if (!Number.isInteger(concurrency) || concurrency < 1) throw new Error("--concurrency must be a positive integer");
const WIDTHS = [1750, 1440, 1366, 390, 360];

/* The problems of one page as laid out, in small checks: each runs in the browser by itself (page.evaluate serialises one function),
   so none reads another. */
const sidewaysScroll = () => {
  const vw = document.documentElement.clientWidth;
  const wide = document.documentElement.scrollWidth > vw || document.body.scrollWidth > vw;
  return wide ? [`the page scrolls sideways (${document.body.scrollWidth} > ${vw})`] : [];
};

/** The bar and the title: boxes past the right or left edge. */
const chromePastEdge = () => {
  const vw = document.documentElement.clientWidth;
  const label = (e) => (e.textContent || e.getAttribute("aria-label") || "").trim().slice(0, 40);
  const visible = (e) => {
    const r = e.getBoundingClientRect();
    return r.width > 0 && getComputedStyle(e).visibility !== "hidden";
  };
  return [...document.querySelectorAll("h1, .kz-site-bar, .kz-site-bar a, .kz-site-bar button")]
    .filter(visible)
    .map((e) => ({ e, r: e.getBoundingClientRect() }))
    .filter(({ r }) => r.left < -0.5 || r.right > vw + 0.5)
    .map(
      ({ e, r }) =>
        `${e.tagName.toLowerCase()} "${label(e)}" runs past the window (${Math.round(r.left)}–${Math.round(r.right)} of ${vw})`,
    );
};

/* Nothing of the content past the right edge: a wide table or code block scrolls inside its own box (overflow-x: auto), it never
   widens the page. Decorative backdrops (aria-hidden, clipped by their section) are not content. */
const contentPastEdge = () => {
  const vw = document.documentElement.clientWidth;
  const scrolls = (e) => {
    for (let p = e.parentElement; p && p !== document.body; p = p.parentElement)
      if (/(auto|scroll)/.test(getComputedStyle(p).overflowX)) return true;
    return false;
  };
  /* What only a screen reader reads (a chart's data table in a 1 px clipped box, the « sr-only » pattern) is not on the screen. */
  const visuallyHidden = (e) => {
    for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) {
      const r = p.getBoundingClientRect();
      if (r.width <= 1 && r.height <= 1 && getComputedStyle(p).overflow.includes("hidden")) return true;
    }
    return false;
  };
  const past = [...document.querySelectorAll("main *")].find((e) => {
    if (e.closest("[aria-hidden='true']") || scrolls(e) || visuallyHidden(e)) return false;
    const r = e.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.right > vw + 0.5;
  });
  return past
    ? [
        `${past.tagName.toLowerCase()}.${String(past.className).split(" ")[0]} runs past the window (right ${Math.round(past.getBoundingClientRect().right)} of ${vw})`,
      ]
    : [];
};

/* A post's actions (other language, read later): the same height and the same centre line, within 1 px. */
const bylineActions = () => {
  const acts = [...document.querySelectorAll(".bl-byline-actions > :is(a, button)")]
    .map((e) => e.getBoundingClientRect())
    .filter((r) => r.width);
  const out = [];
  for (const r of acts.slice(1)) {
    if (Math.abs(r.height - acts[0].height) > 1)
      out.push(`the post's actions differ in height (${Math.round(acts[0].height)} and ${Math.round(r.height)} px)`);
    if (Math.abs(r.top + r.height / 2 - (acts[0].top + acts[0].height / 2)) > 1)
      out.push("the post's actions are not on one centre line");
  }
  return out;
};

const titleOverflow = () => {
  const h1 = document.querySelector("h1");
  return h1 && h1.scrollWidth > h1.clientWidth + 1
    ? [`the h1 is wider than its box (${h1.scrollWidth} > ${h1.clientWidth})`]
    : [];
};

/* A plate's head reads « fig. N — title » at the left, the description under it (krizaka-internal#3880): the title starts near the
   head's left edge (the number is the ::before just before it), and the description sits below the title, never beside it. */
const figureHead = () => {
  const out = [];
  for (const head of document.querySelectorAll("figcaption.kz-plate-head")) {
    const title = head.querySelector(".kz-plate-title")?.getBoundingClientRect();
    const sub = head.querySelector(".kz-plate-sub")?.getBoundingClientRect();
    const box = head.getBoundingClientRect();
    if (!title?.width) continue;
    if (title.left - box.left > 120)
      out.push(`a figure's title floats ${Math.round(title.left - box.left)} px from its « fig. N — »`);
    if (sub?.width && sub.top < title.bottom - 1)
      out.push("a figure's description sits beside its title, not under it");
  }
  return out;
};

/* The byline: the avatar sits beside the name (on a phone too), never alone above it. */
const bylineBeside = () => {
  const mark = document.querySelector(".bl-byline-mark")?.getBoundingClientRect();
  const name = document.querySelector(".bl-byline-name")?.getBoundingClientRect();
  return mark?.width && name?.width && name.top >= mark.bottom - 1
    ? ["the avatar sits alone above the author's name"]
    : [];
};

/* The other language's link (krizaka-internal#3907): on a desktop it sits flush with the right edge of the text column (the lead's
   right edge, ±2 px) and on the name's line (centre-y ±2 px); on a phone it wraps under the author lines, aligned left with the
   avatar. Measured, so a later CSS change cannot move it silently. */
const BYLINE_LINK_WIDTHS = [1280, 360];
const BYLINE_THEMES = ["dark", "light"];
const IS_POST = /\/(basics|story)\/[^/]+\/$/;
/* Every post is measured at every width (LAYOUT_CHECKS); the two themes on the first post of each language and section only: the layout
   does not depend on the theme, and a full second pass over every post took the CI past its 30 minutes. */
const themedSeen = new Set();
const themedSample = (path) => {
  if (!IS_POST.test(path)) return false;
  const key = path.slice(0, path.lastIndexOf("/", path.length - 2) + 1);
  if (themedSeen.has(key)) return false;
  themedSeen.add(key);
  return true;
};
const bylineLanguageLink = () => {
  const q = (s) => document.querySelector(s)?.getBoundingClientRect();
  const link = q(".bl-byline-other");
  const name = q(".bl-byline-name");
  const lead = q(".kz-hero-lead");
  const mark = q(".bl-byline-mark");
  if (!link?.width || !name?.width) return [];
  const out = [];
  if (document.documentElement.clientWidth > 640) {
    if (lead?.width && Math.abs(link.right - lead.right) > 2)
      out.push(
        `the language link's right edge (${Math.round(link.right)}) is not the text column's (${Math.round(lead.right)})`,
      );
    const dy = link.top + link.height / 2 - (name.top + name.height / 2);
    if (Math.abs(dy) > 2) out.push(`the language link is ${Math.round(dy)} px off the name's line`);
  } else {
    if (link.top < name.bottom - 1) out.push("the language link is not under the author lines on a phone");
    if (mark?.width && Math.abs(link.left - mark.left) > 2)
      out.push("the language link is not aligned left on a phone");
  }
  return out;
};

/* The share row (krizaka-internal#3907): every item is a discreet link — no border, no background — so « Partager… » and
   « Copier le lien » read like the networks' links. */
const shareRowQuiet = () => {
  const out = [];
  for (const e of document.querySelectorAll(".bl-share > :is(a, button)")) {
    const cs = getComputedStyle(e);
    if (!e.getBoundingClientRect().width) continue;
    const name = (e.textContent || "").trim();
    const border = ["Top", "Right", "Bottom", "Left"].some(
      (side) => cs[`border${side}Style`] !== "none" && parseFloat(cs[`border${side}Width`]) > 0,
    );
    if (border) out.push(`the share row's « ${name} » has a border`);
    if (!/^(transparent|rgba\(\d+, \d+, \d+, 0\))$/.test(cs.backgroundColor) || cs.backgroundImage !== "none")
      out.push(`the share row's « ${name} » has a background`);
  }
  return out;
};

const LAYOUT_CHECKS = [
  sidewaysScroll,
  chromePastEdge,
  contentPastEdge,
  bylineActions,
  titleOverflow,
  figureHead,
  bylineBeside,
  bylineLanguageLink,
  shareRowQuiet,
];

/* The basics' path (krizaka-internal#1869): at 1440×900 the whole ordered list fits one screen below the bar (so it reads in five
   seconds), its steps read 01 → N in the DOM and top to bottom on the page, each with its one link. */
const BASICS_FIT = { width: 1440, height: 900, max: 560 };
const basicsPathFits = ({ max }) => {
  const ol = document.querySelector("ol.bl-path");
  if (!ol) return ["no basics path (ol.bl-path)"];
  const out = [];
  const box = ol.getBoundingClientRect();
  if (box.height > max) out.push(`the path is ${Math.round(box.height)} px tall (max ${max}): it must fit one screen`);
  const steps = [...ol.querySelectorAll(":scope > li")];
  const tops = steps.map((li) => li.getBoundingClientRect().top);
  const numbers = steps.map((li) => li.querySelector(".bl-path-no")?.textContent?.trim());
  if (steps.length === 0) out.push("the path has no step");
  if (numbers.some((n, i) => n !== String(i + 1).padStart(2, "0"))) out.push(`steps are numbered ${numbers.join(" ")}`);
  if (tops.some((t, i) => i > 0 && t <= tops[i - 1])) out.push("the steps do not run top to bottom");
  if (steps.some((li) => li.querySelectorAll("a.bl-path-link").length !== 1)) out.push("a step lacks its one link");
  return out;
};

/* A newcomer finds where to start (krizaka-internal#3600): in the first screen (1440×900 and 360×780) the start line's two links,
   chapter 1 and the basics, are on screen. */
const FIRST_SCREENS = [
  { width: 1440, height: 900 },
  { width: 360, height: 780 },
];
const startLinksInFirstScreen = ({ height }) => {
  const links = [...document.querySelectorAll(".bl-home-start a")];
  const out = [];
  if (links.length !== 2) return [`the start line has ${links.length} links (chapter 1 and the basics)`];
  if (!/\/story\/[^/]+\/$/.test(new URL(links[0].href).pathname))
    out.push("the first start link is not a chapter page");
  if (new URL(links[1].href).hash !== "#basics") out.push("the second start link is not #basics");
  for (const a of links) {
    const r = a.getBoundingClientRect();
    if (r.width === 0 || r.top < 0 || r.bottom > height)
      out.push(`the start link "${a.textContent}" is not in the first screen`);
  }
  return out;
};

const ring = () => {
  const a = document.activeElement;
  const c = getComputedStyle(a);
  const shadow = c.boxShadow !== "none" && !/^(rgba\(0, 0, 0, 0\) 0px 0px 0px 0px,? ?)+$/.test(c.boxShadow);
  return {
    tag: a.tagName,
    inBar: !!a.closest(".kz-site-bar"),
    outline: c.outlineStyle !== "none" && parseFloat(c.outlineWidth) > 0,
    shadow,
  };
};

const problems = [];
const browser = await chromium.launch();
try {
  for (const path of ["/en/basics/", "/fr/basics/", "/en/", "/fr/"]) {
    const page = await browser.newPage({ viewport: { width: BASICS_FIT.width, height: BASICS_FIT.height } });
    await page.goto(base + path, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    for (const p of await page.evaluate(basicsPathFits, BASICS_FIT))
      problems.push(`${path} @${BASICS_FIT.width}: ${p}`);
    await page.close();
  }
  for (const path of ["/en/", "/fr/"])
    for (const screen of FIRST_SCREENS) {
      const page = await browser.newPage({ viewport: screen });
      await page.goto(base + path, { waitUntil: "load" });
      await page.evaluate(() => document.fonts.ready);
      for (const p of await page.evaluate(startLinksInFirstScreen, screen))
        problems.push(`${path} @${screen.width}×${screen.height}: ${p}`);
      await page.close();
    }
  const widthProblems = async (path) => {
    const found = [];
    for (const width of WIDTHS) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      await page.goto(base + path, { waitUntil: "load" });
      await page.evaluate(() => document.fonts.ready);
      for (const check of LAYOUT_CHECKS)
        for (const p of await page.evaluate(check)) found.push(`${path} @${width}: ${p}`);
      /* every icon centred on its text line, within 1 px (krizaka-internal#4001) */
      for (const p of iconProblems(await page.evaluate(iconOffsets))) found.push(`${path} @${width}: ${p}`);
      await page.close();
    }
    return found;
  };
  const bylineProblems = async (path) => {
    const found = [];
    for (const colorScheme of themedSample(path) ? BYLINE_THEMES : [])
      for (const width of BYLINE_LINK_WIDTHS) {
        const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme });
        await context.addInitScript((t) => localStorage.setItem("kz-theme", t), colorScheme);
        const themed = await context.newPage();
        await themed.goto(base + path, { waitUntil: "load" });
        await themed.evaluate(() => document.fonts.ready);
        for (const p of await themed.evaluate(bylineLanguageLink)) found.push(`${path} @${width} ${colorScheme}: ${p}`);
        await context.close();
      }
    return found;
  };
  const focusProblems = async (path) => {
    const found = [];
    const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
    await page.goto(base + path, { waitUntil: "load" });
    const onLoad = await page.evaluate(ring);
    if (onLoad.inBar && (onLoad.outline || onLoad.shadow)) found.push(`${path}: a bar link wears a focus ring on load`);
    const brand = page.locator(".kz-site-bar a").first();
    await brand.click();
    await page.waitForLoadState("load");
    const clicked = await page.evaluate(ring);
    if (clicked.inBar && (clicked.outline || clicked.shadow))
      found.push(`${path}: the logo keeps a focus ring after a click`);
    await page.goto(base + path, { waitUntil: "load" });
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press("Tab");
      const r = await page.evaluate(ring);
      if (!r.inBar) continue;
      if (!r.outline) found.push(`${path}: a bar link has no focus ring for the keyboard`);
      if (r.outline && r.shadow) found.push(`${path}: a bar link wears two focus rings (outline and shadow)`);
      break;
    }
    await page.close();
    return found;
  };
  const checkPath = async (path) => [
    ...(await widthProblems(path)),
    ...(await bylineProblems(path)),
    ...(await focusProblems(path)),
  ];
  const started = Date.now();
  const total = paths.length;
  const perPath = await mapPool(paths, concurrency, checkPath, (n) => {
    if (n % 25 === 0 || n === total)
      console.log(`check-layout: ${n}/${total} pages, ${Math.round((Date.now() - started) / 1000)} s`);
  });
  for (const found of perPath) problems.push(...found);
  console.log(
    `check-layout: ${total} pages in ${Math.round((Date.now() - started) / 1000)} s (${concurrency} at a time)`,
  );
} finally {
  await browser.close();
}
if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(
  `check-layout: ${paths.length} pages × ${WIDTHS.join(", ")} px, bar and h1 inside the window; focus rings for the keyboard only`,
);
