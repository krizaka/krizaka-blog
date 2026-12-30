"use client";

/* The link of an article in a list. A click names the title that was clicked, and that one only, as the title of the article's page
   (ArticleTitle): the page change then carries it there. Named all the time, every title of the list would leave on its own. */

import Link from "next/link";
import type { ComponentProps } from "react";
import { sharedElementStyle } from "@krizaka/ui/motion";
import { articleTitleName } from "@/lib/article-title";

export function ArticleLink({ href, onClick, ...props }: Readonly<ComponentProps<typeof Link> & { href: string }>) {
  return (
    <Link
      {...props}
      href={href}
      onClick={(event) => {
        onClick?.(event);
        const link = event.currentTarget;
        // The heading, when there is one: an inline link on two lines is two boxes, which the browser cannot carry.
        const title = link.closest<HTMLElement>("h2, h3, h4") ?? link;
        Object.assign(title.style, sharedElementStyle(articleTitleName(href)));
      }}
    />
  );
}
