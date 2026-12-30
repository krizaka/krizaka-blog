#!/usr/bin/env node
/* The page contract of a chapter and of a basic, on the built site (krizaka-internal#3643, founder 2026-11-15: « comment ça se fait que
   les contrôles ne l'ont pas détecté »): a regression of the end of a post went through because nothing read the built pages for it.
   After the build (out/ exists):

     node scripts/check-post-pages.mjs [--out out]

   After the text come, in this order, the pager (the texts around it and the story, in one navigation), the books and the newsletter's
   form (krizaka-internal#8122). Nothing of the page signs it or shares it. */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import matter from "gray-matter";
import { hasClass, readHtml } from "./html-tree.mjs";

/** The parts of the end, in their order. */
const END = [
  { name: "the pager", is: (el) => el.name === "nav" },
  { name: "the books", is: (el) => el.attribs["aria-labelledby"] === "emporter" },
  { name: "the newsletter's form", is: (el) => el.attribs["aria-labelledby"] === "subscribe" },
];

/** What is wrong with the end of one built page: `{ locale, section }` of its address, `section` being « story » or « basics ». */
export function endProblems(html, { locale, section }) {
  const page = readHtml(html);
  const [article] = page.tags("article", (el) => hasClass(el, "bl-article"));
  if (!article) return ["the page has no text (article.bl-article)"];
  const home = `/${locale}/`;
  const linksIn = (nav) =>
    page.tags("a", (a) => a.startIndex > nav.startIndex && a.endIndex < nav.endIndex).map((a) => a.attribs);
  const after = ["nav", "section"]
    .flatMap((tag) => page.tags(tag, (el) => el.startIndex > article.endIndex))
    .filter((el) => el.name !== "nav" || linksIn(el).some((a) => a.rel === "prev" || a.rel === "next"))
    .sort((a, b) => a.startIndex - b.startIndex);
  const at = END.map(({ is }) => after.findIndex(is));
  const problems = END.filter((_, i) => at[i] === -1).map(({ name }) => `${name} is missing after the text`);
  if (problems.length === 0 && at.some((n, i) => n < (at[i - 1] ?? 0)))
    problems.push(`the end is not in order: ${END.map(({ name }) => name).join(", ")}`);
  const pager = after[at[0]];
  if (pager) {
    const links = linksIn(pager);
    if (!links.some((a) => a.href === home)) problems.push("the pager does not lead back to the story");
    const elsewhere = links.filter((a) => a.rel && !a.href.startsWith(`${home}${section}/`));
    for (const a of elsewhere) problems.push(`the pager leads out of /${section}/: ${a.href}`);
  }
  return problems;
}

/** The built pages of the published texts of one folder. */
function builtPages(root, out, folder, section) {
  return readdirSync(join(root, folder)).flatMap((file) => {
    const [, slug, locale] = file.match(/^(.+)\.(en|fr)\.mdx$/) ?? [];
    const page = join(out, `${locale}`, section, `${slug}`, "index.html");
    if (!slug || matter(readFileSync(join(root, folder, file), "utf8")).data.draft || !existsSync(page)) return [];
    return [{ id: `${locale}/${section}/${slug}`, locale, section, html: readFileSync(page, "utf8") }];
  });
}

function main() {
  const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
  const i = process.argv.indexOf("--out");
  const out = resolve(root, i === -1 ? "out" : process.argv[i + 1]);
  const basics = builtPages(root, out, "content/posts", "basics");
  const chapters = builtPages(root, out, "content/chapters", "story");
  const problems = [...basics, ...chapters].flatMap((page) =>
    endProblems(page.html, page).map((p) => `${page.id}: ${p}`),
  );
  if (basics.length === 0) problems.push("no built page was found under /basics/");
  if (chapters.length === 0) problems.push("no built page was found under /story/");
  if (problems.length > 0) {
    console.error(`check-post-pages:\n  ${problems.join("\n  ")}`);
    process.exit(1);
  }
  console.log(`check-post-pages: ${basics.length} basics and ${chapters.length} chapters end as contracted`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
