/* The language-only part of lib/i18n.ts: the locales, and the URLs of a language. It holds no message, so a client component can import it
   without bundling both catalogues (messages/en.json + fr.json, ~32 KB) — those are read on the server (lib/i18n.ts) and the active one is
   handed down by I18nProvider. */
export { format } from "@krizaka/i18n";

export type Locale = "en" | "fr";
export const LOCALES: readonly Locale[] = ["en", "fr"];
export const DEFAULT_LOCALE: Locale = "en";

/** The language as an address writes it: a value of this list, never the one a page was given. */
const SEGMENTS = new Map<string, Locale>(LOCALES.map((locale) => [locale, locale]));
export function localeSegment(locale: Locale): Locale {
  const segment = SEGMENTS.get(locale);
  if (segment) return segment;
  throw new Error(`${JSON.stringify(locale)} is not a language of the blog`);
}

/** The URL of a path in a language: English under /en, French under /fr. `path` starts with "/" (the home is "/"). */
export function localizedPath(locale: Locale, path: string): string {
  const clean = path === "/" ? "" : path.replace(/\/$/, "");
  return `/${localeSegment(locale)}${clean}/`;
}

/** The language of a URL path, and the path without its language prefix. An address without one is an old English address
    (krizaka-internal#8118). */
export function splitLocale(pathname: string): { locale: Locale; path: string } {
  const locale = LOCALES.find((l) => pathname === `/${l}` || pathname.startsWith(`/${l}/`));
  return locale
    ? { locale, path: pathname.slice(`/${locale}`.length) || "/" }
    : { locale: DEFAULT_LOCALE, path: pathname || "/" };
}

/**
 * Where the language switch lands: the same page in the other language. A post lands on its translation when there is one
 * (`translated`: the slugs that exist in both languages), else on the other language's home — never on a page that would 404.
 */
export function languageSwitchPath(other: Locale, path: string, translated: readonly string[]): string {
  const clean = path === "/" ? "/" : path.replace(/\/$/, "");
  const post = /^\/posts\/([a-z0-9]+(?:-[a-z0-9]+)*)$/.exec(clean);
  if (post) return translated.includes(post[1]) ? localizedPath(other, clean) : localizedPath(other, "/");
  return localizedPath(other, clean);
}

/** The prefix of the files that stay where readers and networks hold them (the feeds, the Open Graph images): the root for English
    (krizaka-internal#8118). The pages are under /en and /fr (localizedPath). */
export const filePrefix = (locale: Locale) => (locale === "en" ? "" : "/fr");
