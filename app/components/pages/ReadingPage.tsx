import Link from "next/link";
import { MDXRemote } from "next-mdx-remote/rsc";
import remarkGfm from "remark-gfm";
import rehypeSlug from "rehype-slug";
import { DescriptionList } from "@krizaka/ui/description-list";
import { Section } from "@krizaka/ui/page";
import { PageHero } from "@krizaka/ui/page-hero";
import { Toc, TocLayout } from "@krizaka/ui/toc";
import { INLINE_LINK } from "../inline-link";
import { NewsletterSection } from "../newsletter/NewsletterSection";
import { RowFacts } from "../PostRow";
import { TakeStory } from "../TakeStory";
import { ArticleTitle } from "./ArticleTitle";
import { CoverImage } from "./CoverImage";
import { mdxComponentsFor } from "./mdx";
import { formatPeriod } from "./PostList";
import { Signature } from "./Signature";
import { asSentence } from "@/lib/as-sentence";
import { basicsInOrder, splitBasics } from "@/lib/basics";
import { blurUrl } from "@/lib/blur";
import { chaptersOf, type Chapter } from "@/lib/chapters";
import { format, getDictionary, localizedPath } from "@/lib/i18n";
import { jsonLd } from "@/lib/json-ld";
import { coverOf } from "@/lib/media";
import { postsOf, type Post } from "@/lib/posts";
import { headingsOf, neighbours } from "@/lib/reading.ts";
import { absoluteUrl, chapterOgUrl, chapterPath, postJsonLd, postPath } from "@/lib/seo";

type Neighbour = Readonly<{ href: string; place: string; title: string }>;

/** What a chapter and a basic do not share: where the text stands among the others, and what is known of it. */
type Setting = Readonly<{
  facts: string[];
  versus?: Chapter["versus"];
  prev?: Neighbour;
  next?: Neighbour;
  toc: string;
  nav: string;
  data: ReturnType<typeof postJsonLd>;
  /** Its own books, by the name lib/downloads.json knows them by. */
  bookKey?: string;
}>;

function settingOfChapter(chapter: Chapter): Setting {
  const { locale, slug } = chapter;
  const t = getDictionary(locale);
  const place = (c: Chapter) => format(t.chapter.label, { n: String(c.chapter) });
  const link = (c?: Chapter): Neighbour | undefined =>
    c && { href: localizedPath(locale, chapterPath(c.slug)), place: place(c), title: c.title };
  const { prev, next } = neighbours(chaptersOf(locale), slug);
  return {
    facts: [place(chapter), formatPeriod(chapter.period, locale)],
    versus: chapter.versus,
    prev: link(prev),
    next: link(next),
    toc: t.chapter.toc,
    nav: t.chapter.nav,
    data: postJsonLd(chapter, undefined, chapterPath(slug), chapterOgUrl(locale, slug), {
      position: chapter.chapter,
      name: t.home.title,
      url: absoluteUrl(locale, "/"),
    }),
    bookKey: slug,
  };
}

function settingOfBasic(post: Post): Setting {
  const { locale, slug } = post;
  const t = getDictionary(locale);
  const path = basicsInOrder(splitBasics(postsOf(locale)).basics);
  const place = (p: Post) =>
    format(t.basics.step, { n: String(path.findIndex((x) => x.slug === p.slug) + 1), total: String(path.length) });
  const link = (p?: Post): Neighbour | undefined =>
    p && { href: localizedPath(locale, postPath(p.slug)), place: place(p), title: p.title };
  const { prev, next } = neighbours(path, slug);
  return {
    facts: path.some((p) => p.slug === slug) ? [place(post)] : [],
    prev: link(prev),
    next: link(next),
    toc: t.post.toc,
    nav: t.basics.nav,
    data: postJsonLd(post),
  };
}

const upperFirst = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function PagerLink({ to, label, rel }: Readonly<{ to: Neighbour; label: string; rel: "prev" | "next" }>) {
  return (
    <Link
      href={to.href}
      rel={rel}
      className={`group grid min-h-11 gap-1 rounded-sm py-4 text-fg no-underline focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-ring ${rel === "next" ? "sm:text-right" : ""}`}
    >
      <span className="text-body-sm text-fg-secondary">
        {label} · {to.place}
      </span>
      <span className="font-display text-title-md group-hover:underline">{to.title}</span>
    </Link>
  );
}

const settingOf = (text: Chapter | Post): Setting =>
  "chapter" in text ? settingOfChapter(text) : settingOfBasic(text);

/** The first screen: the way back, the title, the sentence, the facts, and what a chapter faced then built. */
export function ReadingHead({ text }: Readonly<{ text: Chapter | Post }>) {
  const { locale } = text;
  const t = getDictionary(locale);
  const { facts, versus } = settingOf(text);
  const minutes = format(t.post.readingTime, { minutes: String(text.readingMinutes) });
  return (
    <PageHero
      className="bl-hero bl-reading-head"
      backdrop="none"
      back={{ href: localizedPath(locale, "/"), label: t.post.back }}
      linkAs={Link}
      title={<ArticleTitle>{text.title}</ArticleTitle>}
      lead={text.description}
    >
      <div className="grid w-full max-w-(--bl-measure) gap-6">
        <RowFacts facts={[...facts, minutes].map((fact) => ({ key: fact, fact }))} />
        {versus && (
          <DescriptionList
            className="gap-0 divide-y divide-border-default border-y border-border-default [&_dd]:mt-1 [&_dd]:text-body-md [&_dt]:text-body-sm [&>div]:py-3"
            items={[
              { term: t.chapter.faced, details: asSentence(upperFirst(versus.faced)) },
              { term: t.chapter.built, details: asSentence(upperFirst(versus.built)) },
            ]}
          />
        )}
      </div>
    </PageHero>
  );
}

/** What comes after the text: the signature of a chapter, the texts around it and the way back, the books, the newsletter. */
export function ReadingEnd({ text }: Readonly<{ text: Chapter | Post }>) {
  const { locale } = text;
  const tc = getDictionary(locale).chapter;
  const { prev, next, nav, bookKey } = settingOf(text);
  return (
    <>
      <Section spacing="sm" reveal={false}>
        {"chapter" in text && <Signature locale={locale} />}
        <nav aria-label={nav}>
          {(prev || next) && (
            <div className="grid border-y border-border-default sm:grid-cols-2 sm:gap-x-16">
              {prev && <PagerLink to={prev} label={tc.previous} rel="prev" />}
              {next && (
                <div className={`min-w-0 sm:col-start-2 ${prev ? "max-sm:border-t max-sm:border-border-default" : ""}`}>
                  <PagerLink to={next} label={tc.nextLabel} rel="next" />
                </div>
              )}
            </div>
          )}
          <p className="mt-6 mb-0 text-body-md">
            <Link href={localizedPath(locale, "/")} className={`inline-flex min-h-11 items-center ${INLINE_LINK}`}>
              {tc.toStory}
            </Link>
          </p>
        </nav>
      </Section>
      <TakeStory locale={locale} bookKey={bookKey} />
      <NewsletterSection locale={locale} />
    </>
  );
}

/* One text of the blog, a chapter (/story/<slug>/) or a basic (/basics/<slug>/): its head, its cover once, the text with its contents on
   the right, then what comes next. */
export function ReadingPage({ text }: Readonly<{ text: Chapter | Post }>) {
  const { locale } = text;
  const { toc, data } = settingOf(text);
  const headings = headingsOf(text.body);
  const cover = text.cover ? coverOf(text.cover) : undefined;
  /* The books are cut from this element (lib/downloads-core.mjs, articleOf). */
  const body = (
    <article className="bl-article">
      {text.draft && <p className="bl-draft">{getDictionary(locale).post.draftNotice}</p>}
      <div className="bl-prose">
        <MDXRemote
          source={text.body}
          components={mdxComponentsFor(locale)}
          options={{ mdxOptions: { remarkPlugins: [remarkGfm], rehypePlugins: [rehypeSlug] } }}
        />
      </div>
    </article>
  );
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(data) }} />
      <ReadingHead text={text} />
      <Section spacing="sm" reveal={false}>
        {cover && (
          <div className="mb-10 max-w-[60rem]">
            <CoverImage
              className="bl-cover"
              cover={cover}
              sizes="(min-width: 64rem) 60rem, 100vw"
              alt={text.coverAlt ?? ""}
              priority
              style={{ backgroundImage: blurUrl(cover.blur) }}
            />
          </div>
        )}
        {headings.length >= 3 ? (
          <TocLayout
            className="bl-reading"
            toc={<Toc label={toc} items={headings.map((h) => ({ id: h.id, label: h.text }))} />}
          >
            {body}
          </TocLayout>
        ) : (
          body
        )}
      </Section>
      <ReadingEnd text={text} />
    </>
  );
}
