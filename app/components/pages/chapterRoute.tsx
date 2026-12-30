import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { chapterOf, chaptersOf, chapterTranslationOf } from "@/lib/chapters";
import type { Locale } from "@/lib/i18n";
import { chapterOgUrl, chapterPath, postMetadata } from "@/lib/seo";
import { ReadingPage } from "./ReadingPage";

type RouteProps = Readonly<{ params: Promise<{ chapter: string }> }>;

/* The chapter page of one language, shared by the en and fr route files. `output: export` needs one param: with no chapter
   yet, a placeholder that renders the 404. */
export function chapterRoute(locale: Locale) {
  return {
    generateStaticParams: () =>
      chaptersOf(locale).length ? chaptersOf(locale).map((c) => ({ chapter: c.slug })) : [{ chapter: "_" }],
    async generateMetadata({ params }: RouteProps): Promise<Metadata> {
      const chapter = chapterOf(locale, (await params).chapter);
      if (!chapter) return {};
      return postMetadata(
        chapter,
        chapterTranslationOf(chapter) ? ["en", "fr"] : [locale],
        chapterPath(chapter.slug),
        chapterOgUrl(locale, chapter.slug),
      );
    },
    async Page({ params }: RouteProps) {
      const chapter = chapterOf(locale, (await params).chapter);
      if (!chapter) notFound();
      return <ReadingPage text={chapter} />;
    },
  };
}
