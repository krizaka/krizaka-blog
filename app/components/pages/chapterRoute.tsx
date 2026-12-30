import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { chapterOf, chaptersOf, chapterTranslationOf } from "@/lib/chapters";
import type { Locale } from "@/lib/i18n";
import { pageKey, retiredTarget, storyStubSlugs } from "@/lib/retired";
import { chapterOgUrl, chapterPath, postMetadata } from "@/lib/seo";
import ChapterPage from "./ChapterPage";
import RetiredPost, { retiredMetadata } from "./RetiredPost";

type RouteProps = Readonly<{ params: Promise<{ chapter: string }> }>;

/* The chapter page of one language, shared by the en and fr route files, and a stub at the old address of a chapter whose slug
   moved (lib/redirects.json, `page:/story/<old>/`). `output: export` needs one param: with no chapter yet, a placeholder that
   renders the 404. */
export function chapterRoute(locale: Locale) {
  const stubKey = (slug: string) => pageKey(`/story/${slug}/`);
  return {
    generateStaticParams: () => {
      const live = chaptersOf(locale).map((c) => c.slug);
      const slugs = [...live, ...storyStubSlugs(new Set(live))];
      return slugs.length ? slugs.map((chapter) => ({ chapter })) : [{ chapter: "_" }];
    },
    async generateMetadata({ params }: RouteProps): Promise<Metadata> {
      const slug = (await params).chapter;
      const chapter = chapterOf(locale, slug);
      if (!chapter) {
        const moved = retiredTarget(locale, stubKey(slug));
        return moved ? retiredMetadata(locale, moved) : {};
      }
      return postMetadata(
        chapter,
        chapterTranslationOf(chapter) ? ["en", "fr"] : [locale],
        chapterPath(chapter.slug),
        chapterOgUrl(locale, chapter.slug),
      );
    },
    async Page({ params }: RouteProps) {
      const slug = (await params).chapter;
      const chapter = chapterOf(locale, slug);
      if (chapter) return <ChapterPage chapter={chapter} />;
      if (retiredTarget(locale, stubKey(slug))) return <RetiredPost locale={locale} slug={stubKey(slug)} />;
      notFound();
    },
  };
}
