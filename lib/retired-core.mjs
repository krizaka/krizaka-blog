/* The pure rule of the /basics/<slug>/ stubs, on the redirects map given (lib/redirects.json), so the tests run it as the site does
   (krizaka-internal#3206: the week 46 post was folded into chapter 27 and its /basics/ address answered 404 although the newsletter linked
   it; a slug key only made the old /posts/ stub). A retired post keeps a stub where it was last published; a live post never has one. */

const STORY = "page:/story/";

/** The target of /basics/<slug>/ in a language when it is a stub: the withdrawn shelf post's key first, else the retired post's slug key. */
export function stubHref(map, locale, slug) {
  return map[`page:/basics/${slug}/`]?.[locale] ?? (slug.includes(":") ? undefined : map[slug]?.[locale]);
}

/** Every /basics/<slug>/ that is a stub in a language: the withdrawn shelf posts and every retired post slug, minus the live posts. */
export function stubSlugs(map, locale, live) {
  const keys = Object.keys(map);
  const shelf = keys
    .filter((k) => k.startsWith("page:/basics/") && k !== "page:/basics/")
    .map((k) => k.slice("page:/basics/".length).replace(/\/$/, ""));
  const posts = keys.filter((k) => !k.includes(":"));
  return [...new Set([...shelf, ...posts])].filter((s) => !live.has(s) && stubHref(map, locale, s));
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

/** A built page that is a stub of a moved address (a 0-second meta refresh, RetiredPost): it leaves at once and never
    paints, so the browser checks (layout, vitals) skip it; check-meta checks the stub itself (krizaka-internal#4029). */
export function isRedirectStub(html) {
  return /<meta[^>]+http-equiv="refresh"/i.test(html);
}
