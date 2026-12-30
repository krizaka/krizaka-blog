import { Section } from "@krizaka/ui/page";
import { asSentence } from "@/lib/as-sentence";
import { chaptersOf } from "@/lib/chapters";
import { downloadsOf, MIME, SERIES_KEY, type Download } from "@/lib/downloads";
import { HOME_SECTIONS } from "@/lib/home-sections";
import { format, getDictionary, type Locale } from "@/lib/i18n";
import { INLINE_LINK } from "./inline-link";
import { ROWS } from "./PostRow";

/* The books of the blog, from lib/downloads.json: the whole story on the home, a chapter's own then the whole story at its end. */

/** « 170 KB » / « 2,1 Mo »: the size, in the unit and the digits of the language (Intl, so no word is typed here). */
export function sizeOf(bytes: number, locale: Locale): string {
  const mb = bytes >= 1024 * 1024;
  return new Intl.NumberFormat(locale, {
    style: "unit",
    unit: mb ? "megabyte" : "kilobyte",
    maximumFractionDigits: mb ? 1 : 0,
    unitDisplay: "short",
  }).format(mb ? bytes / (1024 * 1024) : Math.max(1, Math.round(bytes / 1024)));
}

/** One file: its format (the link), what it is for, its size. `book` names whose it is when the list holds two books. */
function FileRow({ file, locale, book }: Readonly<{ file: Download; locale: Locale; book?: string }>) {
  const d = getDictionary(locale).downloads;
  const { label, use } = {
    epub: { label: d.epubShort, use: d.epubHint },
    pdf: { label: d.pdfShort, use: d.pdfHint },
  }[file.format];
  return (
    <li className="flex flex-wrap items-baseline gap-x-4 py-3 text-body-md">
      <a
        href={file.url}
        download
        hrefLang={locale}
        type={MIME[file.format]}
        className={`inline-flex min-h-11 items-center font-semibold ${INLINE_LINK}`}
      >
        {book ? `${book}, ${label}` : label}
      </a>
      <span className="text-fg-secondary">{use}</span>
      <span className="ml-auto text-body-sm text-fg-secondary tabular-nums">{sizeOf(file.bytes, locale)}</span>
    </li>
  );
}

/** The books to take away: the whole story, after those of the chapter `bookKey` when it has some. */
export function TakeStory({ locale, bookKey }: Readonly<{ locale: Locale; bookKey?: string }>) {
  const d = getDictionary(locale).downloads;
  const story = downloadsOf(locale, SERIES_KEY);
  const own = bookKey ? downloadsOf(locale, bookKey) : [];
  if (story.length === 0 && own.length === 0) return null;
  const alone = own.length === 0;
  return (
    <Section
      id={HOME_SECTIONS.books}
      title={asSentence(d.takeTitle)}
      lead={alone ? format(d.takeLead, { n: String(chaptersOf(locale).length) }) : undefined}
      layout="split"
    >
      <ul className={ROWS} aria-label={alone ? d.takeStory : d.takeTitle}>
        {own.map((file) => (
          <FileRow key={file.url} file={file} locale={locale} book={d.takeChapter} />
        ))}
        {story.map((file) => (
          <FileRow key={file.url} file={file} locale={locale} book={alone ? undefined : d.takeStory} />
        ))}
      </ul>
    </Section>
  );
}
