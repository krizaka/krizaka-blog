#!/usr/bin/env node
/* What every built page shows a search engine (run on out/ after `npm run build`): a <title> of at most 60 characters and
   a meta description of at most 155 (longer ones are cut in the results), exactly one h1, an alt on every image, and no
   NaN or undefined in the text. The blog is one page, the story (krizaka-blog#123): the home must show its sentence, one
   Featured card (the latest chapter) and every chapter in reading order with the latest marked new; no live page links to a
   removed address (the topics, the series, search, saved, the feed page, the old story index — they are stubs).
   Usage: node scripts/check-meta.mjs out   — the 404, the editor (/admin) and the private preview are skipped. */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { hasClass, readHtml } from "./html-tree.mjs";

export const TITLE_MAX = 60;
export const DESCRIPTION_MAX = 155;

const decode = (s) =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(Number.parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replaceAll("&quot;", '"')
    .replaceAll("&apos;", "'")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&amp;", "&");

/** The text between tags, outside <script> and <style> (a scan, not a sanitizer: the build's own HTML, read for a check).
    `prose`: also outside <pre>, the code blocks, where `undefined` is a word of the language quoted, not a broken figure. */
export function visibleText(html, { prose = false } = {}) {
  const out = [];
  let skip = "";
  for (const part of html.split("<").slice(1)) {
    const close = part.indexOf(">");
    if (close < 0) continue;
    const tag = part.slice(0, close).toLowerCase();
    const name = tag.match(/^\/?([a-z0-9-]+)/)?.[1] ?? "";
    if (skip) {
      if (tag.startsWith("/") && name === skip) skip = "";
      continue;
    }
    if ((name === "script" || name === "style" || (prose && name === "pre")) && !tag.startsWith("/")) {
      skip = name;
      continue;
    }
    const text = part.slice(close + 1);
    if (text.trim()) out.push(text);
  }
  return out;
}

const meta = (page, test) => page.tags("meta", test)[0];
const metaNamed = (page, name) => meta(page, (el) => el.attribs.name === name);
const withWidths = (set) => (set ?? "").split(",").filter((c) => TRAILING_WIDTH.test(c)).length;
/** `https://c.example/a-480.avif 480w`: a candidate of a srcset ends with its width. */
const TRAILING_WIDTH = /\s\d+w\s*$/;
/** `0; url=/story/x/`: the content of a 0-second refresh, its target after `url=`. */
const IMMEDIATE_REFRESH = /^0; url=(.+)$/i;
/** `NaN` or `undefined` as a word: a number that failed to compute. */
const BROKEN_FIGURE = /\b(NaN|undefined)\b/;

/** The problems of one page's HTML; an empty list when it is fine. */
export function metaProblems(html) {
  const out = [];
  const page = readHtml(html);
  const titleEl = page.tags("title")[0];
  const title = decode(titleEl && !titleEl.children.some((c) => c.type === "tag") ? page.text(titleEl) : "");
  if (!title) out.push("no title");
  else if ([...title].length > TITLE_MAX)
    out.push(`title is ${[...title].length} characters (max ${TITLE_MAX}): ${title}`);
  const description = metaNamed(page, "description")?.attribs.content;
  if (description === undefined) out.push("no meta description");
  else if ([...decode(description)].length > DESCRIPTION_MAX)
    out.push(`description is ${[...decode(description)].length} characters (max ${DESCRIPTION_MAX})`);
  const h1 = page.tags("h1").length;
  if (h1 !== 1) out.push(`${h1} h1 (one expected)`);
  for (const img of page.tags("img", (el) => !("alt" in el.attribs)))
    out.push(`an image without alt: ${page.source(img).slice(0, 80)}`);
  /* A number that failed to compute (a prop the renderer dropped) must never reach a reader. */
  if (visibleText(html, { prose: true }).some((t) => BROKEN_FIGURE.test(t)))
    out.push("the page shows NaN or undefined");
  return out;
}

/** A post page's cover (the LCP): inside a <picture> whose AVIF source and WebP <img> both carry a srcset of at least three widths and a
    sizes, fetched at high priority and preloaded in the head. The problems; an empty list when it is fine. */
export function coverProblems(html) {
  const page = readHtml(html);
  const img = page.tags("img", (el) => hasClass(el, "bl-cover"))[0];
  if (!img) return ["no cover image (img.bl-cover)"];
  const out = [];
  if (withWidths(img.attribs.srcset) < 3) out.push("the cover's <img> needs a srcset of at least three widths");
  if (!img.attribs.sizes) out.push("the cover's <img> needs sizes");
  if ((img.attribs.fetchpriority ?? "").toLowerCase() !== "high")
    out.push('the cover is the LCP: fetchpriority="high"');
  const source = page.tags("source", (el) => (el.attribs.type ?? "").toLowerCase() === "image/avif")[0];
  if (!source || withWidths(source.attribs.srcset) < 3)
    out.push("the cover needs an AVIF <source> with a srcset of at least three widths");
  const link = page.tags("link", (el) => el.attribs.rel?.toLowerCase() === "preload" && el.attribs.as === "image")[0];
  if (!link || withWidths(link.attribs.imagesrcset) < 3) out.push("the cover is preloaded in the head (imagesrcset)");
  return out;
}

function stripTrailingSlashes(value) {
  let end = value.length;
  while (end > 0 && value[end - 1] === "/") {
    end--;
  }
  return value.slice(0, end);
}

/** Whether a page asks the search engines to leave it out. */
export const isNoindex = (html) => /\bnoindex\b/i.test(metaNamed(readHtml(html), "robots")?.attribs.content ?? "");

/* The file at an old address (scripts/write-stubs.mjs): no description or h1, but a 0-second refresh, a canonical to
   the same address and a visible link to it. With `pageAt` (the HTML of an address of the build): noindex exactly when the page it
   leads to is, else a search engine drops the address before it reads where it leads (krizaka-internal#8118). */
export function stubProblems(html, pageAt) {
  const out = [];
  const page = readHtml(html);
  const refreshTag = meta(page, (el) => el.attribs["http-equiv"]?.toLowerCase() === "refresh");
  const refresh = IMMEDIATE_REFRESH.exec(refreshTag?.attribs.content ?? "")?.[1];
  if (!refresh) out.push("a stub needs a 0-second refresh (meta http-equiv=refresh)");
  const canonical = page.tags("link", (el) => el.attribs.rel?.toLowerCase() === "canonical")[0]?.attribs.href;
  if (!canonical) out.push("a stub needs a canonical");
  else if (refresh && !stripTrailingSlashes(canonical).endsWith(stripTrailingSlashes(refresh)))
    out.push(`the stub's canonical (${canonical}) is not its refresh target (${refresh})`);
  if (refresh && pageAt && isNoindex(html) !== isNoindex(pageAt(refresh)))
    out.push(`the stub and its target (${refresh}) do not agree on noindex`);
  if (refresh && !html.includes(`<a href="${refresh}"`)) out.push(`a stub has no visible link to ${refresh}`);
  if (visibleText(html, { prose: true }).some((t) => BROKEN_FIGURE.test(t)))
    out.push("the page shows NaN or undefined");
  return out;
}

const isInside = (el, ancestor) => {
  for (let p = el.parent; p; p = p.parent) if (p === ancestor) return true;
  return false;
};
const isChapter = (el) => el.name === "a" && /^\/(en|fr)\/story\/[^/]+\/$/.test(el.attribs.href ?? "");

/** The titles of a page go down one level at a time. */
function headingProblems(page) {
  const levels = page.findAll((el) => /^h[1-6]$/.test(el.name)).map((el) => Number(el.name[1]));
  return levels.flatMap((level, i) =>
    level > (levels[i - 1] ?? 0) + 1 ? [`an h${level} follows an h${levels[i - 1]}`] : [],
  );
}

/** The home (`/en/`, `/fr/`): the latest chapter with the page's one picture, the others latest first, none twice, and the way in
    for a new reader (chapter 1, the basics). */
export function homeProblems(html) {
  const page = readHtml(html);
  const out = headingProblems(page);
  /* A Section's id is its heading's (`aria-labelledby`). */
  const inSection = (id, wanted) => {
    const section = page.find((el) => el.name === "section" && el.attribs["aria-labelledby"] === id);
    return section ? page.findAll((el) => wanted(el) && isInside(el, section)) : [];
  };
  const latest = inSection("dernier", isChapter).map((a) => a.attribs.href);
  if (latest.length !== 1) out.push(`the home shows ${latest.length} latest chapters (#dernier), not one`);
  if (inSection("dernier", (el) => el.name === "img").length !== 1) out.push("the latest chapter has no cover");
  const main = page.tags("main")[0];
  const pictures = page.findAll((el) => el.name === "img" && (!main || isInside(el, main)));
  if (pictures.length > 1)
    out.push(`the home has ${pictures.length} pictures: only the latest chapter shows its cover`);

  const rows = inSection("chapitres", isChapter).map((a) => a.attribs.href);
  if (!rows.length) out.push("the home lists no chapter (#chapitres)");
  const twice = [...latest, ...rows].filter((href, i, all) => all.indexOf(href) !== i);
  if (twice.length) out.push(`on the home twice: ${twice.join(", ")}`);
  const dates = inSection("chapitres", (el) => el.name === "time").map((el) => el.attribs.datetime);
  if (dates.some((date, i) => i > 0 && date > dates[i - 1])) out.push("the chapters are not latest first");

  const start = page.tags("p", (el) => hasClass(el, "bl-start"))[0];
  const ways = start ? page.findAll((el) => el.name === "a" && isInside(el, start)).map((a) => a.attribs.href) : [];
  if (!ways.includes(rows.at(-1))) out.push("the start line does not link chapter 1 (the last row of the list)");
  if (!ways.some((href) => href?.endsWith("#bases"))) out.push("the start line does not link the basics (#bases)");
  return out;
}

/** The sections of the one-page blog that were removed (stubs now): a live page never links to them. */
export const REMOVED_SECTIONS = ["tags", "series", "search", "saved", "feed"];
/** The exact addresses removed too: the old story index and the posts index. */
export const REMOVED_INDEXES = ["/story/", "/posts/"];

/** True when an address (`/tags/ai/`, `/fr/story/`) is one the one-page blog removed. */
export function isRemovedAddress(href) {
  const path = href.replace(/^\/(en|fr)(?=\/)/, "");
  return REMOVED_INDEXES.includes(path) || REMOVED_SECTIONS.some((section) => path.startsWith(`/${section}/`));
}

export function removedLinkProblems(html) {
  const hrefs = readHtml(html)
    .findAll((el) => "href" in el.attribs)
    .map((el) => el.attribs.href);
  return [...new Set(hrefs.filter(isRemovedAddress).map((href) => `href="${href}"`))].map(
    (m) => `links to a removed address: ${m}`,
  );
}

/** The problems of one built page: a stub is checked as a stub, a live page as an article (its meta, its links, the home's story,
    and its cover on a chapter or a published shelf post). `pageAt` reads another page of the build, by its address. */
export function pageProblems(html, rel, pageAt) {
  if (/http-equiv="refresh"/i.test(html)) return stubProblems(html, pageAt);
  const out = [...metaProblems(html), ...removedLinkProblems(html)];
  if (rel === "en/" || rel === "fr/") out.push(...homeProblems(html));
  if (rel && CHAPTER.test(rel)) out.push(...coverProblems(html));
  if (rel && BASICS.test(rel) && !html.includes('class="bl-draft"')) out.push(...coverProblems(html));
  return out;
}
/** `en/story/x/` or `fr/story/x/`: a chapter, which carries a cover always, draft or not (krizaka-blog#280). */
const CHAPTER = /^(en|fr)\/story\/[^/]+\/$/;
/** `en/basics/x/` or `fr/basics/x/`: a shelf post, which carries a cover only when published (not a draft). */
const BASICS = /^(en|fr)\/basics\/[^/]+\/$/;

/** The folders of the build that are not pages to check: the editor, the private preview, assets, the 404. */
export const SKIPPED = ["admin", "preview", "_next", "og", "fr/og", "404", "_not-found"];
const isSkipped = (rel) => SKIPPED.some((name) => rel === name || rel.startsWith(`${name}/`));

function* pages(dir, root = dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const rel = relative(root, p);
    if (isSkipped(rel)) continue;
    if (statSync(p).isDirectory()) yield* pages(p, root);
    else if (name === "index.html") yield p;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2] ?? "out";
  const problems = [];
  const pageAt = (address) => readFileSync(join(dir, address.split("#")[0], "index.html"), "utf8");
  let n = 0;
  for (const file of pages(dir)) {
    n++;
    const html = readFileSync(file, "utf8");
    const rel = `/${relative(dir, file).replace(/index\.html$/, "")}`;
    for (const p of pageProblems(html, rel.slice(1), pageAt)) problems.push(`${rel}: ${p}`);
  }
  if (problems.length) {
    console.error(problems.join("\n"));
    process.exit(1);
  }
  console.log(
    `check-meta: ${n} pages — titles ≤ ${TITLE_MAX}, descriptions ≤ ${DESCRIPTION_MAX}, one h1, every image with an alt, the home's story, no link to a removed page`,
  );
}
