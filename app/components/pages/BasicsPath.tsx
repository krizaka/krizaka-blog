import { PostRow, ROWS } from "../PostRow";
import { format, getDictionary, localizedPath, type Locale } from "@/lib/i18n";
import { basicsInOrder } from "@/lib/basics";
import type { Post } from "@/lib/posts";
import { postPath } from "@/lib/seo";

/** The basics in the order they are read, one row a step. */
export function BasicsPath({
  posts,
  locale,
  label,
  titleAs,
}: Readonly<{ posts: Post[]; locale: Locale; label: string; titleAs?: "h2" | "h3" }>) {
  const t = getDictionary(locale);
  const ordered = basicsInOrder(posts);
  return (
    <ol className={ROWS} aria-label={label}>
      {ordered.map((post, i) => (
        <PostRow
          key={post.slug}
          as={titleAs}
          href={localizedPath(locale, postPath(post.slug))}
          title={post.title}
          line={post.description}
          facts={[
            { key: "step", fact: format(t.basics.step, { n: String(i + 1), total: String(ordered.length) }) },
            { key: "minutes", fact: format(t.post.readingTime, { minutes: String(post.readingMinutes) }) },
          ]}
        />
      ))}
    </ol>
  );
}
