import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { articleTitleName, unbrokenTitle } from "../lib/article-title.ts";

/* From page to page and from one language to the other without a blank flash, and an article's title that goes from the list to its
   page (krizaka-internal#8359). The motion is @krizaka/ui's; the blog says where it applies and keeps it to opacity. */
const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const component = (name) => read(`app/components/${name}.tsx`);
const css = read("app/globals.css");
const library = readFileSync(createRequire(import.meta.url).resolve("@krizaka/ui/motion.css"), "utf8");

/** What stands between the braces opened by `head` (the first one), on one line. */
function blockOf(sheet, head) {
  const from = sheet.indexOf("{", sheet.indexOf(head));
  assert.ok(sheet.includes(head), `${head} is in the stylesheet`);
  let depth = 0;
  for (let at = from; at < sheet.length; at++) {
    if (sheet[at] === "{") depth++;
    if (sheet[at] === "}" && --depth === 0)
      return sheet
        .slice(from + 1, at)
        .replace(/\s+/g, " ")
        .trim();
  }
  return assert.fail(`${head} never closes`);
}

test("an inside link changes the page through one transition, around the content and nothing else", () => {
  const root = component("SiteRoot");
  assert.equal(root.match(/<RoutePageTransition>/g)?.length, 1);
  assert.match(
    root,
    /<main id="main" className="flex-1">\s*<RoutePageTransition>\{children\}<\/RoutePageTransition>\s*<\/main>/,
  );
  // Keyed by the address: a section of the same page (#bases) never fades the page.
  const wrapper = component("RoutePageTransition");
  assert.match(wrapper, /import \{ PageTransition \} from "@krizaka\/ui\/motion"/);
  assert.match(wrapper, /<PageTransition routeKey=\{usePathname\(\)\}>/);
});

test("the page changes in opacity, nothing rises, and a click during the change goes through the pictures to what has none", () => {
  assert.equal(blockOf(css, "html::view-transition-new(.kz-page)"), "animation-name: bl-page-in;");
  assert.equal(blockOf(css, "@keyframes bl-page-in"), "from { opacity: 0; }");
  assert.equal(blockOf(css, "\n::view-transition {"), "pointer-events: none;");
});

test("a page left while scrolled fades under the bar, never over it, and the bar keeps its place", () => {
  assert.ok(component("TopBar").includes("[view-transition-name:site-bar]"));
  assert.equal(blockOf(css, "::view-transition-group(site-bar)"), "animation-name: none;");
});

test("French to English is another document: the two cross-fade, only when motion is allowed", () => {
  assert.equal(css.match(/@view-transition\b/g).length, 1);
  const allowed = css.slice(0, css.indexOf("@view-transition")).lastIndexOf("@media");
  assert.equal(
    blockOf(css.slice(allowed), "@media (prefers-reduced-motion: no-preference)"),
    "@view-transition { navigation: auto; }",
  );
  // Reduced motion: the library cuts every view transition of the document, the titles included.
  assert.match(
    library,
    /prefers-reduced-motion: reduce\)[^}]*::view-transition-new\(\*\) \{ animation: none !important/,
  );
});

test("an article opened from the list: its title there and its title on its page share one name", () => {
  // The list has the link's address, the page its own pathname: the export writes both, with or without the last slash.
  for (const address of ["/story/what-a-gpu-costs", "/fr/story/what-a-gpu-costs", "/fr/basics/anatomy-of-an-ai-prompt"])
    assert.equal(articleTitleName(`${address}/`), articleTitleName(address));
  assert.equal(articleTitleName("/fr/story/what-a-gpu-costs/"), "article-fr-story-what-a-gpu-costs");
  assert.notEqual(articleTitleName("/story/a/"), articleTitleName("/story/b/"));
});

test("the two languages of one article never share a name: the title would fly from its place in one to its place in the other", () => {
  for (const address of ["/story/what-a-gpu-costs/", "/basics/anatomy-of-an-ai-prompt/"])
    assert.notEqual(articleTitleName(address), articleTitleName(`/fr${address}`));
  // The page names its title from its own address, which says the language; a slug does not.
  assert.match(component("pages/ArticleTitle"), /sharedElementStyle\(articleTitleName\(usePathname\(\)\)\)/);
});

test("a title never starts a line with its colon or its question mark", () => {
  assert.equal(
    unbrokenTitle("Un prompt d'IA : ce que « ça » change ?"),
    "Un prompt d'IA\u00a0: ce que «\u00a0ça\u00a0» change\u00a0?",
  );
  assert.equal(unbrokenTitle("An AI prompt: what changes?"), "An AI prompt: what changes?");
});

test("every list opens an article through ArticleLink, and both kinds of article wear ArticleTitle", () => {
  assert.match(component("PostRow"), /linkAs: LinkTag = ArticleLink/);
  assert.match(component("pages/HomePage"), /<ArticleLink\s/, "the latest chapter");
  assert.ok(component("pages/ReadingPage").includes("title={<ArticleTitle>{text.title}</ArticleTitle>}"));
});

test("only the title that was clicked wears its name: a page full of names would fly apart at every change", () => {
  const link = component("pages/ArticleLink");
  assert.match(link, /onClick=\{[\s\S]*sharedElementStyle\(articleTitleName\(/);
  assert.doesNotMatch(link, /style=\{/);
});

test("nothing runs for ever: every mark of the blog is drawn at rest", () => {
  const marks = ["TopBar", "FamilyStrip"].flatMap(
    (name) => component(name).match(/<(?:Krizaka|Product)Logo[^>]*>/g) ?? [],
  );
  assert.equal(marks.length, 2);
  for (const mark of marks) assert.match(mark, /animated=\{false\}/);
});
