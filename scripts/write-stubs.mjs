/* The files at the old addresses (krizaka-internal#8118). English was served at the root until /en: feeds, mails, books and other sites
   hold those addresses, and the host has no room for redirect rules (.do/app.yaml, max 10). So each one is a small file that leads to
   the page: the English pages of the export (read from out/en, no second list), then the retired addresses of lib/redirects.json, in
   both languages. The root opens the reader's language.
   A script moves the reader with their `?…` and `#…`; without a script, the 0-second refresh does. The refresh is inside <noscript>, or
   it could overtake the script on a slow network and lose the query. */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { siteUrl } from "../lib/links.ts";
import { isRedirectStub, retiredAddresses } from "../lib/retired-core.mjs";
import { isNoindex } from "./check-meta.mjs";

const SITE = siteUrl("blog");
const LOCALES = ["en", "fr"];
const readJson = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const WORDS = Object.fromEntries(LOCALES.map((l) => [l, readJson(`../messages/${l}.json`).moved]));

const attribute = (value) => value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
/** A string inside a <script>: no `<`, so nothing closes the element. */
const scriptString = (value) => JSON.stringify(value).replaceAll("<", String.raw`\u003c`);

/** One small page: where it leads (`target`), the script that goes there, and what a reader without a script sees. It is noindex only
    when its target is (`isClosed`): a search engine may skip the script of a noindex page, and would not learn where the page went. */
const page = ({ locale, title, isClosed, target, script, body }) => `<!DOCTYPE html>
<html lang="${locale}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>${title}</title>${isClosed ? '\n<meta name="robots" content="noindex, follow">' : ""}
<link rel="canonical" href="${SITE}${attribute(target)}">
<script>${script}</script>
<noscript><meta http-equiv="refresh" content="0; url=${attribute(target)}"></noscript>
</head>
<body>
${body}
</body>
</html>
`;

/** The file at an old address. `title` is the HTML of the target's own <title>. */
function stubPage({ locale, target, title, isClosed }) {
  const [path, section] = target.split("#");
  const anchor = section ? scriptString("#" + section) : '""';
  return page({
    locale,
    title,
    isClosed,
    target,
    script: `location.replace(${scriptString(path)}+location.search+(location.hash||${anchor}))`,
    body: `<p>${WORDS[locale].lead} <a href="${attribute(target)}">${title}</a></p>`,
  });
}

const homeLink = (locale) =>
  `<a href="/${locale}/" hreflang="${locale}" lang="${locale}">${WORDS[locale].language}</a>`;

/** The file at `/`: a French browser opens the French home, any other the English one. */
const rootPage = ({ title, isClosed }) =>
  page({
    locale: "en",
    title,
    isClosed,
    target: "/en/",
    script: String.raw`location.replace((/^fr\b/i.test((navigator.languages||[navigator.language])[0])?"/fr/":"/en/")+location.search+location.hash)`,
    body: `<p>${LOCALES.map(homeLink).join(" · ")}</p>`,
  });

/** The addresses of the English pages of an export, without their language: `/`, `/story/x/`. */
const englishPaths = (out) =>
  readdirSync(join(out, "en"), { recursive: true })
    .filter((file) => file === "index.html" || file.endsWith("/index.html"))
    .map((file) => `/${file.slice(0, -"index.html".length)}`);

/** What an old address says of its target, read in the export: the HTML of its title, and whether it is noindex. An old address
    that leads to no page stops the build. */
function targetOf(out, target) {
  const file = join(out, target.split("#")[0], "index.html");
  if (!existsSync(file)) throw new Error(`write-stubs: ${target} is not a page of the build`);
  const html = readFileSync(file, "utf8");
  return { title: /<title>([^<]*)<\/title>/.exec(html)?.[1] ?? "", isClosed: isNoindex(html) };
}

/** Writes the file of every old address into an export and returns how many. A file Next wrote is never overwritten. The private preview
    (`previewPath`) had no old address, so it gets none. */
export function writeStubs(out, { redirects = readJson("../lib/redirects.json"), previewPath = "" } = {}) {
  if (previewPath) return 0;
  const moved = englishPaths(out).map((path) => ({ locale: "en", path, target: `/en${path}` }));
  const written = new Set();
  for (const { locale, path, target } of [...moved, ...retiredAddresses(redirects)]) {
    const file = join(out, path, "index.html");
    const isReal = existsSync(file) && !isRedirectStub(readFileSync(file, "utf8"));
    if (isReal || written.has(path)) continue;
    const said = targetOf(out, target);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, path === "/" ? rootPage(said) : stubPage({ locale, target, ...said }));
    written.add(path);
  }
  return written.size;
}
