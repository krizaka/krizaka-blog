import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { Locale } from "@/lib/i18n";
import { retiredTarget } from "@/lib/retired";
import RetiredPost, { retiredMetadata } from "./RetiredPost";

type RouteProps<P> = Readonly<{ params: Promise<P> }>;

/* The page and metadata of a retired address in one language: `slugOf` turns the route params into the stub's key
   (lib/redirects.json). Shared by the en and fr route files, which only name the language. */
export function retiredRoute<P>(locale: Locale, slugOf: (params: P) => string) {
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
