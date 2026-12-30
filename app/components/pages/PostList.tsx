import { PostRow, ROWS } from "../PostRow";
import { format, getDictionary, localizedPath, type Locale } from "@/lib/i18n";
import type { Post } from "@/lib/posts";
import { postPath } from "@/lib/seo";

export const formatDate = (iso: string, locale: Locale): string =>
  new Intl.DateTimeFormat(locale === "en" ? "en-CA" : "fr-CA", { dateStyle: "long", timeZone: "UTC" }).format(
    new Date(`${iso}T12:00:00Z`),
  );

/** A month (`YYYY-MM`) in words: `December 2026`, `décembre 2026`. */
export const formatMonth = (month: string, locale: Locale): string =>
  new Intl.DateTimeFormat(`${locale}-CA`, { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${month}-01T12:00:00Z`),
  );

/** A chapter's period (`YYYY-MM-DD` or `YYYY-MM-DD/YYYY-MM-DD`) as one short range: `Oct 16 – 23, 2026`, `16–23 oct. 2026`. */
export function formatPeriod(period: string, locale: Locale): string {
  const [from, to] = period.split("/");
  const fmt = new Intl.DateTimeFormat(locale === "en" ? "en-CA" : "fr-CA", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
  const day = (iso: string) => new Date(`${iso}T12:00:00Z`);
  return to && to !== from ? fmt.formatRange(day(from), day(to)) : fmt.format(day(from));
}

/** Posts as rows: the title, the summary, the date and the reading time. */
export function PostList({ posts, locale, label }: Readonly<{ posts: Post[]; locale: Locale; label: string }>) {
  const { readingTime } = getDictionary(locale).post;
  return (
    <ul className={ROWS} aria-label={label}>
      {posts.map((post) => (
        <PostRow
          key={post.slug}
          href={localizedPath(locale, postPath(post.slug))}
          title={post.title}
          line={post.description}
          facts={[
            { key: "date", fact: <time dateTime={post.date}>{formatDate(post.date, locale)}</time> },
            { key: "minutes", fact: format(readingTime, { minutes: String(post.readingMinutes) }) },
          ]}
        />
      ))}
    </ul>
  );
}
