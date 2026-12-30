import Link from "next/link";
import { chaptersOf } from "@/lib/chapters";
import { HOME_SECTIONS } from "@/lib/home-sections";
import { getDictionary, localizedPath, type Locale } from "@/lib/i18n";
import { chapterPath } from "@/lib/seo";
import { INLINE_LINK } from "./inline-link";

/** Where a new reader starts: chapter 1, or the basics (their section of the home). */
export function StartLine({ locale, className }: Readonly<{ locale: Locale; className: string }>) {
  const h = getDictionary(locale).home;
  const first = chaptersOf(locale).find((c) => c.chapter === 1);
  if (!first) return null;
  return (
    <p className={`bl-start text-body-md text-fg-secondary ${className}`}>
      {h.startPre}
      <Link href={localizedPath(locale, chapterPath(first.slug))} className={INLINE_LINK}>
        {h.startChapter}
      </Link>
      {h.startMid}
      <Link href={`${localizedPath(locale, "/")}#${HOME_SECTIONS.basics}`} className={INLINE_LINK}>
        {h.startBasics}
      </Link>
      {h.startPost}
    </p>
  );
}
