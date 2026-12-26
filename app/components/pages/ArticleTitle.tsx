"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { sharedElementStyle } from "@krizaka/ui/motion";
import { articleTitleName } from "@/lib/article-title";

/** The words of an article's h1, under the name the list's link gives them on a click (ArticleLink). */
export function ArticleTitle({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <span className="block" style={sharedElementStyle(articleTitleName(usePathname()))}>
      {children}
    </span>
  );
}
