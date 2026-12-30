import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { linksOf, renderAt } from "./helpers/render.mjs";

/* One bar on every page (krizaka-internal#8119): the mark and « Blog » (the way home), three links, the theme and the language.
   No tag menu, no second bar, no search, no saved posts, no GitHub, no feed (the footer carries them). Rendered by the root, and
   by the 404 once per language. */
const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const messages = { en: JSON.parse(read("messages/en.json")), fr: JSON.parse(read("messages/fr.json")) };
const bar = read("app/components/TopBar.tsx");

const LINKS = {
  fr: ["Les chapitres", "Les bases", "Infolettre"],
  en: ["The chapters", "The basics", "Newsletter"],
};
const barAt = (address, props) => renderAt("app/components/TopBar.tsx", address, { translated: [], ...props });

for (const [locale, words] of Object.entries(LINKS)) {
  test(`${locale}: the bar is the way home and its three links`, async () => {
    const own = linksOf(await barAt(`/${locale}/`));
    assert.deepEqual(own[0], { href: `/${locale}/`, words: messages[locale].bar.name });
    assert.deepEqual(
      own.slice(1, 4),
      ["#chapitres", "#bases", `/${locale}/newsletter/`].map((href, i) => ({ href, words: words[i] })),
    );
    assert.equal(own.length, 4, "no other link; the languages open from their button");
  });
}

test("away from the home the two sections are the home's, none is current", async () => {
  const own = linksOf(await barAt("/fr/story/why-krizaka/")).map((l) => l.href);
  assert.deepEqual(own, ["/fr/", "/fr/#chapitres", "/fr/#bases", "/fr/newsletter/"]);
});

test("the current page is marked; the 404 leads to the homes, whatever its address", async () => {
  const [current] = (await barAt("/en/newsletter/")).match(/<a\b[^>]*aria-current="page"[^>]*>/);
  assert.match(current, /href="\/en\/newsletter\/"/);
  const lost = linksOf(await barAt("/fr/nulle-part/", { missing: true })).map((l) => l.href);
  assert.deepEqual(lost, ["/fr/", "/fr/#chapitres", "/fr/#bases", "/fr/newsletter/"]);
});

test("one bar, with a phone menu, and nothing of the former ones", () => {
  assert.equal(bar.match(/<NavBar\.Root\b/g)?.length, 1, "one bar");
  assert.match(bar, /<NavBar\.Mobile openLabel=\{b\.open\} closeLabel=\{b\.close\}>/);
  assert.doesNotMatch(
    bar,
    /SearchField|\/search|useSaved|\/saved|\/tags|GitHubMark|REPOSITORY_URL|GITHUB_ORG_URL|KRIZAKA_URL|\/feed|NavBar\.(Menu|Family|Repo)\b/,
  );
  for (const gone of ["lib/bar.ts", "app/components/pages/TopicFilter.tsx"])
    assert.ok(!existsSync(new URL(`../${gone}`, import.meta.url)), gone);
});

test("the language switch is the family's (NavBar.Language), each language landing on the same page", () => {
  assert.match(bar, /from "@krizaka\/ui\/language-switch"/);
  assert.match(bar, /languageSwitchPath\(code, page, translated\)/);
  assert.doesNotMatch(bar, /hrefLang=|languageShort|switchLanguage/, "no hand-made language pill");
});

for (const locale of ["en", "fr"]) {
  test(`${locale}: the bar's words are in the messages, and only those`, () => {
    const b = messages[locale].bar;
    for (const k of [
      "aria",
      "name",
      "home",
      "chapters",
      "basics",
      "newsletter",
      "theme",
      "language",
      "open",
      "close",
      "preferences",
      "skip",
    ])
      assert.ok(typeof b[k] === "string" && b[k].trim().length > 0, `${locale}: bar.${k}`);
    for (const k of ["posts", "tags", "search", "saved", "story", "github", "company", "menu", "toLight", "toDark"])
      assert.equal(b[k], undefined, `${locale}: bar.${k} is gone`);
  });
}

test("the root renders the one bar, and no page renders its own", () => {
  const root = read("app/components/SiteRoot.tsx");
  assert.equal(root.match(/<TopBar /g)?.length, 1);
  for (const file of [
    "app/components/pages/ChapterPage.tsx",
    "app/components/pages/HomePage.tsx",
    "app/components/pages/PostPage.tsx",
    "app/components/pages/BasicsPage.tsx",
  ]) {
    assert.doesNotMatch(read(file), /<TopBar\b|NavBar\.Root/, file);
  }
});
