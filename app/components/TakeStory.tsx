import { Section } from "@krizaka/ui/page";
import { asSentence } from "@/lib/as-sentence";
import { chaptersOf } from "@/lib/chapters";
import { downloadsOf, MIME, SERIES_KEY, type Download } from "@/lib/downloads";
import { HOME_SECTIONS } from "@/lib/home-sections";
import { format, getDictionary, type Locale } from "@/lib/i18n";
import { INLINE_LINK } from "./inline-link";
import { ROWS } from "./PostRow";

/* The books of the blog, from lib/downloads.json: the whole story on the home (`TakeStory`), a chapter and the whole story at the
   end of a chapter (`compact`). A book with no file shows nothing. */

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

/** One file of the whole story: its format (the link), what it is for, its size. */
function FileRow({ file, locale }: Readonly<{ file: Download; locale: Locale }>) {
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
        {label}
      </a>
      <span className="text-fg-secondary">{use}</span>
      <span className="ml-auto text-body-sm text-fg-secondary tabular-nums">{sizeOf(file.bytes, locale)}</span>
    </li>
  );
}

/** One typographic link of the chapter's last line: « EPUB 170 KB ». */
function FileLink({ file, locale, label }: Readonly<{ file: Download; locale: Locale; label: string }>) {
  return (
    <a className="bl-take-link" href={file.url} download hrefLang={locale} type={MIME[file.format]}>
      {label} <span className="bl-take-size">{sizeOf(file.bytes, locale)}</span>
    </a>
  );
}

export function TakeStory({
  locale,
  bookKey = SERIES_KEY,
  compact = false,
}: Readonly<{ locale: Locale; bookKey?: string; compact?: boolean }>) {
  const d = getDictionary(locale).downloads;
  const story = downloadsOf(locale, SERIES_KEY);
  const own = bookKey === SERIES_KEY ? [] : downloadsOf(locale, bookKey);
  if (story.length === 0 && own.length === 0) return null;
  const chapters = chaptersOf(locale);
  const label = (f: "epub" | "pdf") => (f === "epub" ? d.epubShort : d.pdfShort);

  if (compact) {
    const group = (name: string, meta: string | undefined, files: Download[]) => (
      <div className="bl-take-scope">
        <span className="bl-take-group">
          <span className="bl-take-for">
            <b>{name}</b>
            {meta && <span className="bl-take-count"> · {meta}</span>}
          </span>
          <span className="bl-take-links">
            {files.map((f, i) => (
              <span key={f.format}>
                {i > 0 && (
                  <span className="bl-take-dot" aria-hidden="true">
                    {" "}
                    ·{" "}
                  </span>
                )}
                <FileLink file={f} locale={locale} label={label(f.format)} />
              </span>
            ))}
          </span>
        </span>
      </div>
    );
    return (
      <aside className="bl-take-line" aria-labelledby={`bl-take-${bookKey}`}>
        <div className="bl-take-head">
          <h2 id={`bl-take-${bookKey}`} className="bl-take-label">
            {d.takeTitle}
          </h2>
        </div>
        <div className="bl-take-scopes">
          {group(d.takeChapter, undefined, own)}
          {group(d.takeStory, format(d.takeChapters, { n: String(chapters.length) }), story)}
        </div>
      </aside>
    );
  }

  return (
    <Section
      id={HOME_SECTIONS.books}
      title={asSentence(d.takeTitle)}
      lead={format(d.takeLead, { n: String(chapters.length) })}
      layout="split"
    >
      <ul className={ROWS} aria-label={d.takeStory}>
        {story.map((file) => (
          <FileRow key={file.format} file={file} locale={locale} />
        ))}
      </ul>
    </Section>
  );
}
