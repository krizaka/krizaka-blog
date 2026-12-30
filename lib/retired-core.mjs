/* The old addresses of the blog, read from the redirects map given (lib/redirects.json, the single source), so the tests run the rule as
   the build does. Three kinds of key:
   - `<slug>`: a retired post, at `/posts/<slug>/` and at `/basics/<slug>/`, where it was last published (krizaka-internal#3206: the week
     46 post answered 404 at the address the newsletter linked);
   - `series:<id>`: a retired series, at `/series/<id>/`;
   - `page:<path>`: a removed page (krizaka-blog#123, the blog is one page), at `<path>`. `page:/story/<old>/` is a chapter whose slug
     moved: the chapter keeps its first address as its identifier (krizaka-internal#8578).
   An English address is at the root, where it was published (krizaka-internal#8118); a French one is under /fr. Each becomes a small
   file that leads to its target (scripts/write-stubs.mjs): the permanent move a static host can give. */

const SERIES = "series:";
const PAGE = "page:";
const STORY = `${PAGE}/story/`;

/** The paths a key of the map was published at, without its language. */
function pathsOf(key) {
  if (key.startsWith(PAGE)) return [key.slice(PAGE.length)];
  if (key.startsWith(SERIES)) return [`/series/${key.slice(SERIES.length)}/`];
  return [`/posts/${key}/`, `/basics/${key}/`];
}

/** Every old address, in each language, with the page it leads to: `{ locale, path, target }`. A removed page's own key wins over a
    slug, and an address that is its own target is a live page, so it is not listed. */
export function retiredAddresses(map) {
  const found = new Map();
  const pagesFirst = Object.keys(map).sort((a, b) => Number(b.startsWith(PAGE)) - Number(a.startsWith(PAGE)));
  for (const key of pagesFirst)
    for (const [locale, target] of Object.entries(map[key]))
      for (const page of pathsOf(key)) {
        const path = locale === "fr" ? `/fr${page}` : page;
        if (path !== target && !found.has(path)) found.set(path, { locale, path, target });
      }
  return [...found.values()];
}

/** The slugs a chapter had before this one, the first one first (krizaka-internal#8578): the `page:/story/<old>/` keys that lead to the
    chapter itself, not to one of its sections. What a reader's tools know the chapter by (a feed, a book) is its first address. */
export function formerSlugs(map, slug) {
  return Object.keys(map)
    .filter((key) => key.startsWith(STORY) && map[key].en.endsWith(`/story/${slug}/`))
    .map((key) => key.slice(STORY.length, -1));
}

/** The slug a chapter was first published under. */
export const firstSlug = (map, slug) => formerSlugs(map, slug)[0] ?? slug;

/** A built page that is a stub of a moved address (a 0-second meta refresh): it leaves at once and never paints, so the browser
    checks (layout, vitals) skip it; check-meta checks the stub itself (krizaka-internal#4029). */
export function isRedirectStub(html) {
  return /<meta[^>]+http-equiv="refresh"/i.test(html);
}
