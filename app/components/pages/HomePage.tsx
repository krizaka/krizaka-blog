import Link from "next/link";
import { Section } from "@krizaka/ui/page";
import { PageHero } from "@krizaka/ui/page-hero";
import { ChapterIndex } from "@krizaka/ui/chapter";
import { format, getDictionary, localizedPath, type Locale } from "@/lib/i18n";
import { chapterNumber, chaptersOf } from "@/lib/chapters";
import { HOME_SECTIONS } from "@/lib/home-sections";
import { latestFeatured, postsNewestFirst, storyRows } from "@/lib/home";
import { postsOf } from "@/lib/posts";
import { formatDate } from "./PostList";
import { splitBasics } from "@/lib/basics";
import { chapterPath, postPath } from "@/lib/seo";
import { coverOf, type Cover } from "@/lib/media";
import { ArticleLink } from "./ArticleLink";
import { BasicsPath } from "./BasicsPath";
import { PostCard } from "./PostCard";
import { Signature } from "./Signature";
import { TakeStory } from "../TakeStory";
import { NewsletterSection } from "../newsletter/NewsletterSection";

const upperFirst = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** The print's picture: the WebP set and its intrinsic size (the album keeps the aspect-ratio, so nothing shifts). */
const albumCover = (c: Cover) => ({ src: c.src, srcSet: c.srcSet, width: c.width, height: c.height });

/* The home is the story (krizaka-blog#123), one page read in five seconds, then deeper on demand:
   - the title and the one sentence that says what this is: the notes from building Krizaka, then who writes them (the byline;
     À propos is in the footer);
   - Featured: one card, the latest chapter (cover, title, its line, date, « Read the chapter »);
   - the chapters in reading order, 1 → N, one ruled line each (the number in the margin, the title the link, the quiet
     period), the latest marked « New »: a timeline you follow, never a feed (lib/home.ts); what was faced → built is on the
     chapter's own head, never repeated here (krizaka-blog#127);
   - the founder's signature closes the story (one block, after the chapters);
   - at the end, « The basics » as quiet links, then the one newsletter line. The footer follows (SiteRoot).
   Every piece is a @krizaka/ui block: PageHero, Section (the Cahier's § in the margin), the post card, ChapterIndex. */
export default function HomePage({ locale }: Readonly<{ locale: Locale }>) {
  const t = getDictionary(locale);
  const h = t.home;
  const chapters = chaptersOf(locale);
  const posts = postsOf(locale);
  const featuredItem = latestFeatured(chapters, posts);
  const rows = storyRows(chapters, featuredItem?.kind === "chapter" ? featuredItem.item : undefined);
  const { basics, others } = splitBasics(posts);
  /* The posts that are not a way in (the weekly, the integration notes) stay on the home as quiet links under the path, newest
     first: the home is the story, never a feed of cards (krizaka-blog#123, krizaka-internal#3219). */
  const newestFirst = postsNewestFirst(others);
  /* An address is built from known values only: a slug of lower-case words (the file names of content/), never anything else. */
  const safe = (slug: string) => (/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ? slug : "");
  const href = (slug: string) => localizedPath(locale, chapterPath(safe(slug)));
  const first = chapters.find((c) => c.chapter === 1);
  let n = 0;
  const no = () => `§ ${++n}`;
  return (
    <>
      <PageHero
        eyebrow={h.eyebrow}
        title={h.title}
        lead={<span className="bl-home-sentence">{h.lead}</span>}
        linkAs={Link}
      >
        <p className="bl-home-byline">
          {/* The name is the way to his story, /about/ (lost with « Who writes » in krizaka-blog#126, restored 2026-10-31). */}
          {h.byline.split("{author}")[0]}
          <Link href={localizedPath(locale, "/about/")} className="bl-home-story" title={h.bylineStory}>
            {(t.authors as Record<string, string>).oussama}
          </Link>
          {h.byline.split("{author}")[1]}
        </p>
        {first && (
          <p className="bl-home-start">
            {h.startPre}
            <Link href={href(first.slug)} className="bl-home-story">
              {h.startChapter}
            </Link>
            {h.startMid}
            <a href={`#${HOME_SECTIONS.basics}`} className="bl-home-story">
              {h.startBasics}
            </a>
            {h.startPost}
          </p>
        )}
        <TakeStory locale={locale} />
      </PageHero>
      {featuredItem && (
        <Section id="featured" title={h.featuredTitle} reveal={false} number={no()} margin>
          {featuredItem.kind === "chapter" && (
            <PostCard
              post={featuredItem.item}
              locale={locale}
              feature
              priority
              titleAs="h3"
              href={href(featuredItem.item.slug)}
              kicker={format(t.chapter.label, { n: chapterNumber(featuredItem.item.chapter) })}
              cta={h.readChapter}
            />
          )}
          {featuredItem.kind === "post" && (
            <PostCard
              post={featuredItem.item}
              locale={locale}
              feature
              priority
              titleAs="h3"
              href={localizedPath(locale, postPath(safe(featuredItem.item.slug)))}
              cta={h.readPost}
            />
          )}
        </Section>
      )}
      {rows.length > 0 && (
        <Section
          id={HOME_SECTIONS.chapters}
          title={h.chaptersTitle}
          lead={h.chaptersLead}
          reveal={false}
          divider
          number={no()}
          margin
          paper="lines"
        >
          <ChapterIndex
            label={h.chaptersTitle}
            newLabel={h.new}
            linkAs={ArticleLink}
            paper={false}
            variant="album"
            chapters={rows.map(({ chapter: c, isNew, shown }) => ({
              number: chapterNumber(c.chapter),
              title: c.title,
              href: href(c.slug),
              // The album (krizaka-ui#621): the chapter's cover as a taped print, and one short line, what we built.
              detail: upperFirst(c.versus.built),
              cover: c.cover ? albumCover(coverOf(c.cover)) : undefined,
              period: <time dateTime={shown}>{formatDate(shown, locale)}</time>,
              isNew,
            }))}
          />
        </Section>
      )}
      {/* The story ends with his signature (founder 2026-11-01): after the last chapter, before the practical links, so it reads as
          the author's mark on the whole timeline, not a banner. Same component as the chapters and About: drawn once on arrival,
          still under reduced motion; the quote is read inside it from the messages. */}
      {rows.length > 0 && (
        <Section reveal={false} spacing="sm">
          <Signature locale={locale} />
        </Section>
      )}
      {basics.length > 0 && (
        <Section id={HOME_SECTIONS.basics} title={h.basicsTitle} lead={h.basicsLead} divider number={no()} margin>
          <p className="bl-path-for">{t.basics.for}</p>
          <BasicsPath posts={basics} locale={locale} label={h.basicsTitle} />
          {newestFirst.length > 0 && (
            <nav className="bl-path-more" aria-label={h.postsTitle}>
              <p className="bl-path-for">{h.postsTitle}</p>
              <ul>
                {newestFirst.map((p) => (
                  <li key={p.slug}>
                    <Link href={localizedPath(locale, postPath(safe(p.slug)))}>{p.title}</Link>{" "}
                    <time dateTime={p.date}>{formatDate(p.date, locale)}</time>
                  </li>
                ))}
              </ul>
            </nav>
          )}
        </Section>
      )}
      <NewsletterSection locale={locale} where="home" />
    </>
  );
}
