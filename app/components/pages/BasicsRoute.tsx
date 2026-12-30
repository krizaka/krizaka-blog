import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { Locale } from "@/lib/i18n";
import { postOf, postsOf, translationOf } from "@/lib/posts";
import { postMetadata } from "@/lib/seo";
import { ReadingPage } from "./ReadingPage";

type Props = { params: Promise<{ slug: string }> };

/* « Les bases »: the shelf's live posts at /en/basics/<slug>/ and /fr/basics/<slug>/ (a withdrawn one leaves a file at its old address,
   scripts/write-stubs.mjs). `output: export` needs one param: a placeholder renders the 404.
   One definition for both languages: each route file only binds its locale. */
export function basicsRoute(locale: Locale) {
  return {
    generateStaticParams: () => {
      const params = postsOf(locale).map((p) => ({ slug: p.slug }));
      return params.length ? params : [{ slug: "_" }];
    },
    generateMetadata: async ({ params }: Props): Promise<Metadata> => {
      const post = postOf(locale, (await params).slug);
      if (!post) return {};
      return postMetadata(post, translationOf(post) ? ["en", "fr"] : [locale]);
    },
    Page: async ({ params }: Props) => {
      const post = postOf(locale, (await params).slug);
      if (!post) notFound();
      return <ReadingPage text={post} />;
    },
  };
}
