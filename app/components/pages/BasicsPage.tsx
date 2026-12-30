import Link from "next/link";
import { PageHero } from "@krizaka/ui/page-hero";
import { Section } from "@krizaka/ui/page";
import { INLINE_LINK } from "../inline-link";
import { BasicsPath } from "./BasicsPath";
import { PostList } from "./PostList";
import { seriesLead, seriesName } from "./series-label";
import { asSentence } from "@/lib/as-sentence";
import { splitBasics } from "@/lib/basics";
import { HOME_SECTIONS } from "@/lib/home-sections";
import { getDictionary, localizedPath, type Locale } from "@/lib/i18n";
import { jsonLd } from "@/lib/json-ld";
import { postsOf } from "@/lib/posts";
import { collectionJsonLd } from "@/lib/seo";

/* « Les bases » (/en/basics/, /fr/basics/): the texts that teach, in the order they are read, and the way back to the chapters. Its
   words are the series' name and lead. */
export function BasicsPage({ locale }: Readonly<{ locale: Locale }>) {
  const t = getDictionary(locale);
  const { basics, others } = splitBasics(postsOf(locale));
  const name = seriesName(locale, "basics");
  const lead = seriesLead(locale, "basics");
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(collectionJsonLd(locale, "/basics", name, lead)) }}
      />
      <PageHero className="bl-hero" backdrop="none" title={asSentence(name)} lead={lead} linkAs={Link}>
        <p className="m-0 max-w-[62ch] text-body-md text-fg-secondary">{t.basics.for}</p>
      </PageHero>
      <Section spacing="sm">
        <BasicsPath posts={basics} locale={locale} label={name} titleAs="h2" />
        <p className="mt-6 mb-0 text-body-md">
          <Link
            href={`${localizedPath(locale, "/")}#${HOME_SECTIONS.chapters}`}
            className={`inline-flex min-h-11 items-center ${INLINE_LINK}`}
          >
            {t.basics.story}
          </Link>
        </p>
      </Section>
      {/* The posts that are not a way in (weekly, integration) stay on this index, under the path. */}
      {others.length > 0 && (
        <Section title={asSentence(t.basics.others)} layout="split">
          <PostList posts={others} locale={locale} label={t.basics.others} />
        </Section>
      )}
    </>
  );
}
