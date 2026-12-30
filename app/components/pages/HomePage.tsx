import Link from "next/link";
import { PageHero } from "@krizaka/ui/page-hero";
import { Section } from "@krizaka/ui/page";
import { INLINE_LINK } from "../inline-link";
import { PostRow, RowFacts, ROWS } from "../PostRow";
import { StartLine } from "../StartLine";
import { TakeStory } from "../TakeStory";
import { ArticleLink } from "./ArticleLink";
import { BasicsPath } from "./BasicsPath";
import { CoverImage } from "./CoverImage";
import { formatDate, formatMonth, PostList } from "./PostList";
import { asSentence } from "@/lib/as-sentence";
import { splitBasics } from "@/lib/basics";
import { chaptersOf, type Chapter } from "@/lib/chapters";
import { postsNewestFirst, storyOf } from "@/lib/home";
import { HOME_SECTIONS } from "@/lib/home-sections";
import { format, getDictionary, localizedPath, type Locale } from "@/lib/i18n";
import { coverOf } from "@/lib/media";
import { postsOf } from "@/lib/posts";
import { chapterPath } from "@/lib/seo";

const upperFirst = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** What the home says of a chapter, large or in a row. */
function wordsOf(chapter: Chapter, locale: Locale) {
  const t = getDictionary(locale);
  return {
    href: localizedPath(locale, chapterPath(chapter.slug)),
    title: chapter.title,
    line: asSentence(upperFirst(chapter.versus.built)),
    facts: [
      { key: "date", fact: <time dateTime={chapter.date}>{formatDate(chapter.date, locale)}</time> },
      { key: "chapter", fact: format(t.chapter.label, { n: String(chapter.chapter) }) },
      { key: "minutes", fact: format(t.post.readingTime, { minutes: String(chapter.readingMinutes) }) },
    ],
  };
}

function LatestChapter({ chapter, locale }: Readonly<{ chapter: Chapter; locale: Locale }>) {
  const { href, title, line, facts } = wordsOf(chapter, locale);
  return (
    <Section aria-labelledby={HOME_SECTIONS.latest} spacing="sm" className="bl-close">
      <div className="grid items-center gap-x-16 gap-y-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        {chapter.cover && (
          <div className="min-w-0">
            <CoverImage
              className="block aspect-video h-auto w-full rounded-lg object-cover"
              cover={coverOf(chapter.cover)}
              sizes="(min-width: 64rem) 42rem, 100vw"
              alt={chapter.coverAlt ?? ""}
              priority
            />
          </div>
        )}
        <div className="min-w-0">
          <h2 id={HOME_SECTIONS.latest} className="m-0 text-body-sm font-semibold text-fg-secondary">
            {getDictionary(locale).home.latestTitle}
          </h2>
          <h3 className="mt-2 mb-0 font-display text-title-lg font-semibold text-fg md:text-display-sm">
            <ArticleLink
              href={href}
              className="rounded-sm text-fg no-underline hover:underline focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-ring"
            >
              {title}
            </ArticleLink>
          </h3>
          <p className="mt-3 mb-0 max-w-[62ch] text-body-lg text-fg-secondary">{line}</p>
          <RowFacts facts={facts} />
        </div>
      </div>
    </Section>
  );
}

/* The home is the story: the latest chapter with its cover, the others as dated rows under their month, then the four basics, the
   books of the whole story and the way to the newsletter. */
export default function HomePage({ locale }: Readonly<{ locale: Locale }>) {
  const t = getDictionary(locale);
  const h = t.home;
  const { latest, months } = storyOf(chaptersOf(locale));
  const { basics, others } = splitBasics(postsOf(locale));
  return (
    <>
      <PageHero className="bl-hero" backdrop="none" title={asSentence(h.title)} lead={h.lead} linkAs={Link}>
        <StartLine locale={locale} className="m-0 max-w-[62ch]" />
      </PageHero>
      {latest && <LatestChapter chapter={latest} locale={locale} />}
      {months.length > 0 && (
        <Section aria-labelledby={HOME_SECTIONS.chapters} spacing="sm">
          {/* Read, not shown: the bar's first link lands here, and the months say the rest. */}
          <h2 id={HOME_SECTIONS.chapters} className="sr-only">
            {h.chaptersTitle}
          </h2>
          {months.map(({ id, chapters }) => (
            <div
              key={id}
              className="grid gap-x-16 gap-y-3 not-first:mt-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]"
            >
              <h3 id={`mois-${id}`} className="m-0 self-start font-display text-title-md text-fg lg:pt-5">
                {upperFirst(formatMonth(id, locale))}
              </h3>
              <ul className={ROWS} aria-labelledby={`mois-${id}`}>
                {chapters.map((chapter) => (
                  <PostRow key={chapter.slug} as="h4" {...wordsOf(chapter, locale)} />
                ))}
              </ul>
            </div>
          ))}
        </Section>
      )}
      {basics.length > 0 && (
        <Section
          id={HOME_SECTIONS.basics}
          title={asSentence(h.basicsTitle)}
          lead={h.basicsLead}
          actions={<p className="m-0 max-w-[52ch] text-body-sm text-fg-secondary">{t.basics.for}</p>}
          layout="split"
        >
          <BasicsPath posts={basics} locale={locale} label={h.basicsTitle} />
        </Section>
      )}
      {others.length > 0 && (
        <Section id={HOME_SECTIONS.posts} title={asSentence(h.postsTitle)} layout="split">
          <PostList posts={postsNewestFirst(others)} locale={locale} label={h.postsTitle} />
        </Section>
      )}
      <TakeStory locale={locale} />
      <Section id={HOME_SECTIONS.newsletter} title={asSentence(t.newsletter.homeTitle)} layout="split">
        {/* The form's address here before krizaka-internal#8121: links already out in the world still land on the newsletter. */}
        <p id="subscribe" className="m-0 max-w-[58ch] text-body-lg text-fg lg:pt-1.5">
          {t.newsletter.homeLead}
        </p>
        <p className="mt-3 mb-0 text-body-md">
          <Link
            href={localizedPath(locale, "/newsletter")}
            className={`inline-flex min-h-11 items-center font-semibold ${INLINE_LINK}`}
          >
            {t.newsletter.homeAction}
          </Link>
        </p>
      </Section>
    </>
  );
}
