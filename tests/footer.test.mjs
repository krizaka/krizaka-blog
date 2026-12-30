import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { linksOf, renderAt } from "./helpers/render.mjs";

/* One footer (krizaka-internal#8119): the family's strip, the blog's own row, one legal line and the blog's accounts, all read from
   @krizaka/org but the row. Rendered by the root after <main>, and by the 404 once per language. */
const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const exists = (file) => {
  try {
    statSync(new URL(`../${file}`, import.meta.url));
    return true;
  } catch {
    return false;
  }
};
const walk = (dir) =>
  readdirSync(new URL(`../${dir}/`, import.meta.url)).flatMap((name) => {
    const rel = `${dir}/${name}`;
    return statSync(new URL(`../${rel}`, import.meta.url)).isDirectory() ? walk(rel) : [rel];
  });

const footerAt = (locale) => renderAt("app/components/SiteFooter.tsx", `/${locale}/`, { locale });
/** The part of the HTML from the element that carries `attribute` to the end of its nav. */
const navOf = (html, attribute) => html.slice(html.indexOf(attribute)).split("</nav>")[0];

const PRODUCTS = ["Sovkora", "Verikora", "Folioviv", "Kridoc", "Krizaka Agents"];

test("the family strip lists Krizaka Agents and not the Lab", async () => {
  const { family } = await import("@krizaka/org");
  const nameOf = (id) => family.find((member) => member.id === id).name;
  const libraries = ["ui", "java", "ts", "rust"].map(nameOf);
  for (const [locale, blog] of [
    ["fr", "Blogue"],
    ["en", "Blog"],
  ]) {
    const strip = navOf(await footerAt(locale), "data-family-strip");
    const words = linksOf(strip).map((l) => l.words);
    assert.deepEqual(words, [nameOf("krizaka"), ...PRODUCTS, ...libraries], locale);
    assert.equal(strip.match(/<svg/g).length, 6, "six marks");
    assert.match(strip, new RegExp(`aria-current="page"[^>]*>${blog}<`), "the blog is where the reader is");
    assert.doesNotMatch(strip, /\bLab\b/);
    assert.ok(linksOf(strip).some((l) => l.href === "https://agents.krizaka.com"));
  }
});

test("the blog's own row has its six places", async () => {
  const row = async (locale) => linksOf(navOf(await footerAt(locale), "data-own-links"));
  assert.deepEqual(await row("fr"), [
    { href: "/fr/#chapitres", words: "Les chapitres" },
    { href: "/fr/#bases", words: "Les bases" },
    { href: "/fr/newsletter/", words: "Infolettre" },
    { href: "/fr/feed.xml", words: "RSS" },
    { href: "/fr/atom.xml", words: "Atom" },
    { href: "/fr/about/", words: "À propos" },
  ]);
  assert.deepEqual(
    (await row("en")).map((l) => l.href),
    ["/en/#chapitres", "/en/#bases", "/en/newsletter/", "/feed.xml", "/atom.xml", "/en/about/"],
  );
});

test("the legal line names the company and its city, without its NEQ (krizaka-internal#8485)", async () => {
  const { org } = await import("@krizaka/org");
  for (const locale of ["fr", "en"]) {
    const html = await footerAt(locale);
    assert.ok(html.includes(org.company.legalName) && html.includes(org.company.city), locale);
    assert.doesNotMatch(html, /NEQ/i);
    assert.ok(!html.includes(org.company.neq), "nor its number");
    for (const { url } of org.footer.legal) assert.ok(html.includes(url[locale]), url[locale]);
    const socials = org.links.social.filter((l) => org.footer.sites.blog.social.includes(l.id));
    for (const { url } of socials) assert.ok(html.includes(url), url);
  }
});

test("the browser gets finished rows, never the settings of the family (krizaka-internal#7676)", () => {
  for (const file of walk("app").filter((f) => f.endsWith(".tsx")))
    if (/^\s*"use client"/.test(read(file))) assert.doesNotMatch(read(file), /@krizaka\/org/, file);
});

test("no local footer data comes back", () => {
  for (const file of ["lib/footer.ts", "lib/family-footer.ts"]) assert.equal(exists(file), false, file);
});

test("the root renders it once, after <main>", () => {
  const root = read("app/components/SiteRoot.tsx");
  assert.equal(root.match(/<SiteFooter\b/g)?.length, 1);
  assert.ok(root.indexOf("</main>") < root.indexOf("<SiteFooter"));
});

test("no other file renders a footer", () => {
  const offenders = walk("app")
    .filter(
      (file) =>
        file.endsWith(".tsx") &&
        !["app/components/SiteFooter.tsx", "app/components/SiteRoot.tsx", "app/global-not-found.tsx"].includes(file),
    )
    .filter((file) => /<SiteFooter\b|<footer\b|<FamilyFooter\b/.test(read(file)));
  assert.deepEqual(offenders, []);
});

test("the footer types no address, no social and no library link", () => {
  const footer = read("app/components/SiteFooter.tsx");
  assert.doesNotMatch(footer, /https?:\/\//);
  assert.doesNotMatch(footer, /instagram|facebook|youtube|linkedin/i);
  for (const file of walk("lib").filter((f) => /\.(ts|tsx|mjs)$/.test(f) && !f.endsWith("links.ts"))) {
    assert.doesNotMatch(
      read(file),
      /\b(UI|JAVA|TS|LAB|RUST)_URL\b|https:\/\/(ui|java|ts|lab|motion)\.krizaka\.com/,
      file,
    );
  }
});

test("the org gives the blog its four socials, the open-source column from the family (Krizaka Rust in it), the legal links", async () => {
  const { footerFor } = await import("@krizaka/org");
  const f = footerFor("blog");
  assert.deepEqual(
    f.social.map((s) => s.id),
    ["instagram", "facebook", "youtube", "linkedin"],
  );
  const os = f.groups.find((g) => g.group === "open-source");
  assert.ok(os.entries.some((e) => e.id === "rust"));
  assert.deepEqual(
    f.legal.map((l) => l.id),
    ["privacy", "terms"],
  );
});

test("the blog's own column words exist in both languages", () => {
  for (const l of ["en", "fr"]) {
    const footer = JSON.parse(read(`messages/${l}.json`)).footer;
    for (const k of ["label", "wearers", "blogColumn", "chapters", "basics", "newsletter", "rss", "atom", "about"]) {
      assert.equal(typeof footer[k], "string", `${l}: ${k}`);
    }
  }
});

test("no founder name in the site chrome (footer and bar)", () => {
  const chrome = [read("app/components/TopBar.tsx"), read("app/components/SiteFooter.tsx")];
  for (const l of ["en", "fr"]) {
    const m = JSON.parse(read(`messages/${l}.json`));
    chrome.push(JSON.stringify(m.footer), JSON.stringify(m.bar));
  }
  for (const text of chrome) assert.doesNotMatch(text, /Oussama|Abid|oussamaABID/i);
});
