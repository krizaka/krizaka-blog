import Link from "next/link";
import { PageHero } from "@krizaka/ui/page-hero";
import { Section } from "@krizaka/ui/page";
import { INLINE_LINK } from "../inline-link";
import { SavedList } from "../SaveOffline";
import { asSentence } from "@/lib/as-sentence";
import { chaptersOf } from "@/lib/chapters";
import { format, getDictionary, localizedPath, type Locale } from "@/lib/i18n";
import { chapterPath } from "@/lib/seo";

/* /en/offline/ and /fr/offline/: the chapters this browser holds, for reading with no connection. It is also the page the service
   worker answers with for a page that is not saved, so it is precached and says so (`notSaved`) in words that hold online too.
   Never indexed, never in the sitemap. */
export function OfflinePage({ locale }: Readonly<{ locale: Locale }>) {
  const t = getDictionary(locale);
  const o = t.offline;
  const chapters = chaptersOf(locale).map((c) => ({
    url: localizedPath(locale, chapterPath(c.slug)),
    title: c.title,
    number: format(t.chapter.label, { n: String(c.chapter) }),
    minutes: format(t.post.readingTime, { minutes: String(c.readingMinutes) }),
  }));
  return (
    <>
      <PageHero className="bl-hero" backdrop="none" title={asSentence(o.title)} lead={o.lead} linkAs={Link}>
        <p className="m-0 max-w-[62ch] text-body-md text-fg-secondary">{o.notSaved}</p>
      </PageHero>
      <Section spacing="sm">
        <SavedList chapters={chapters} />
        <p className="mt-6 mb-0 text-body-md">
          <Link href={localizedPath(locale, "/")} className={`inline-flex min-h-11 items-center ${INLINE_LINK}`}>
            {o.toStory}
          </Link>
        </p>
      </Section>
    </>
  );
}
