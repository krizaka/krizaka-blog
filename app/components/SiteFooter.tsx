import Link from "next/link";
import { org } from "@krizaka/org";
import { SiteFooter as LibraryFooter } from "@krizaka/ui/site-footer";
import { familyLabels } from "@krizaka/ui/sites";
import { HOME_SECTIONS } from "@/lib/home-sections";
import { getDictionary, type Locale } from "@/lib/i18n";
import { filePrefix, localizedPath } from "@/lib/locale";
import FamilyStrip from "./FamilyStrip";

/* The footer of every page, in three rows: the family's strip, the blog's own places, then one line with the company's legal
   identity, its legal pages and the blog's accounts. A server component: the library's footer is a client one and gets the
   finished rows only, so the settings of the whole family stay out of the browser's files (krizaka-internal#7676).
   The company is named by its legal name and its city; its NEQ stays on krizaka.com (krizaka-internal#8485). */
const { legalName, city } = org.company;
const SOCIAL = org.footer.sites.blog.social.flatMap((id) => org.links.social.filter((link) => link.id === id));

export default function SiteFooter({ locale }: Readonly<{ locale: Locale }>) {
  const f = getDictionary(locale).footer;
  const home = localizedPath(locale, "/");
  const files = filePrefix(locale);
  const links = [
    { href: `${home}#${HOME_SECTIONS.chapters}`, label: f.chapters },
    { href: `${home}#${HOME_SECTIONS.basics}`, label: f.basics },
    { href: localizedPath(locale, "/newsletter"), label: f.newsletter },
    { href: `${files}/feed.xml`, label: f.rss },
    { href: `${files}/atom.xml`, label: f.atom },
    { href: localizedPath(locale, "/about"), label: f.about },
  ];
  return (
    <LibraryFooter
      current="blog"
      labels={familyLabels[locale]}
      config={{
        label: f.label,
        columns: [],
        legal: {
          legalName,
          city,
          showVersion: false,
          links: org.footer.legal.map(({ label, url }) => ({
            label: label[locale],
            href: url[locale],
            external: true,
          })),
        },
        social: SOCIAL.map(({ id, label, url }) => ({ id, label, href: url })),
      }}
    >
      <FamilyStrip locale={locale} />
      {/* Gap B7: the library stacks a site's own links; one row of 44 px targets until krizaka-internal#8092. */}
      <nav
        aria-label={f.blogColumn}
        className="flex w-full min-w-0 flex-wrap gap-x-6 gap-y-0 lg:col-span-full"
        data-own-links
      >
        {links.map(({ href, label }) => (
          <Link
            key={href}
            href={href}
            prefetch={false}
            className="inline-flex min-h-11 min-w-11 items-center rounded-sm text-body-sm text-fg-secondary no-underline hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-ring"
          >
            {label}
          </Link>
        ))}
      </nav>
    </LibraryFooter>
  );
}
