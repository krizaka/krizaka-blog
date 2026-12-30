import { Fragment, type ElementType, type ReactNode } from "react";
import { ArticleLink } from "./pages/ArticleLink";

/** The list the rows stand in, a hairline between two of them (`ul`, or `ol` when the order says something). */
export const ROWS = "m-0 list-none divide-y divide-border-default border-y border-border-default p-0";

const ROW_LINK =
  "text-fg no-underline hover:underline rounded-sm focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-ring";

/** What is known of a text, on one line: its date, its number, its reading time. */
export function RowFacts({ facts }: Readonly<{ facts: readonly { key: string; fact: ReactNode }[] }>) {
  return (
    <p className="mt-2 mb-0 text-body-sm text-fg-secondary">
      {facts.map(({ key, fact }, i) => (
        <Fragment key={key}>
          {i > 0 && <span aria-hidden="true"> · </span>}
          <span className="inline-block">{fact}</span>
        </Fragment>
      ))}
    </p>
  );
}

/** One text of the blog in a list: its title (the link), one sentence, its facts, and what can be done with it (`action`). */
export function PostRow({
  href,
  title,
  line,
  facts,
  as: Title = "h3",
  linkAs: LinkTag = ArticleLink,
  action,
}: Readonly<{
  href: string;
  title: string;
  line?: string;
  facts: readonly { key: string; fact: ReactNode }[];
  as?: "h2" | "h3" | "h4";
  linkAs?: ElementType;
  action?: ReactNode;
}>) {
  return (
    <li className="py-5">
      <Title className="m-0 font-display text-title-md text-fg">
        <LinkTag href={href} className={`-my-3 inline-block py-3 ${ROW_LINK}`}>
          {title}
        </LinkTag>
      </Title>
      {line && <p className="mt-1.5 mb-0 max-w-[62ch] text-body-md text-fg-secondary">{line}</p>}
      <RowFacts facts={facts} />
      {action}
    </li>
  );
}
