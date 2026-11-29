import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { Locale } from "@/lib/i18n";
import { pageKey, retiredPagesUnder, retiredSeriesIds, retiredSlugs, retiredTarget } from "@/lib/retired";
import RetiredPost, { retiredMetadata } from "./RetiredPost";

type RouteProps<P> = Readonly<{ params: Promise<P> }>;

/* The page and metadata of a retired address in one language: `slugOf` turns the route params into the stub's key
   (lib/redirects.json). Shared by the en and fr route files, which only name the language. */
function retiredRoute<P>(locale: Locale, slugOf: (params: P) => string) {
  return {
    async generateMetadata({ params }: RouteProps<P>): Promise<Metadata> {
      const target = retiredTarget(locale, slugOf(await params));
      return target ? retiredMetadata(locale, target) : {};
    },
    async Page({ params }: RouteProps<P>) {
      const slug = slugOf(await params);
      if (!retiredTarget(locale, slug)) notFound();
      return <RetiredPost locale={locale} slug={slug} />;
    },
  };
}

/* `output: export` needs one param: with nothing retired, a placeholder that renders the 404. */
const orPlaceholder = <K extends string>(key: K, values: string[]) =>
  values.length ? values.map((v) => ({ [key]: v }) as Record<K, string>) : ([{ [key]: "_" }] as Record<K, string>[]);

/* The topic pages are removed (krizaka-blog#123): each address is a stub to the chapter that absorbed it, a shelf post, or the story. */
export function tagsRoute(locale: Locale) {
  return {
    ...retiredRoute(locale, ({ tag }: { tag: string }) => pageKey(`/tags/${tag}/`)),
    generateStaticParams: () => retiredPagesUnder("/tags/").map((tag) => ({ tag })),
  };
}

/* A series is retired: its address is a stub to the story (the home) or to « Les bases » (lib/redirects.json, `series:<id>`). */
export function seriesRoute(locale: Locale) {
  return {
    ...retiredRoute(locale, ({ series }: { series: string }) => `series:${series}`),
    generateStaticParams: () => orPlaceholder("series", retiredSeriesIds()),
  };
}

/* Only the stubs of the retired posts (lib/retired.ts): a removed post's address goes to its chapter, a shelf post's to /basics/.
   The live posts are at /basics/<slug>/. */
export function postsRoute(locale: Locale) {
  return {
    ...retiredRoute(locale, ({ slug }: { slug: string }) => slug),
    generateStaticParams: () => orPlaceholder("slug", retiredSlugs()),
  };
}
