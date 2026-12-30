import Link from "next/link";
import { PageHero } from "@krizaka/ui/page-hero";
import { Section } from "@krizaka/ui/page";
import { INLINE_LINK } from "../inline-link";
import { StartLine } from "../StartLine";
import { asSentence } from "@/lib/as-sentence";
import { getDictionary, type Locale } from "@/lib/i18n";
import { jsonLd } from "@/lib/json-ld";
import { absoluteUrl } from "@/lib/seo";
import { KRIZAKA_URL, ORGANIZATION_ID } from "@/lib/site";

/** The page for search engines: it presents the Organization (the family's root node), never a person. */
export function aboutJsonLd(locale: Locale) {
  const t = getDictionary(locale);
  const organization = { "@type": "Organization", "@id": ORGANIZATION_ID, name: "Krizaka", url: KRIZAKA_URL };
  return {
    "@context": "https://schema.org",
    "@type": "AboutPage",
    name: t.about.title,
    description: t.about.seoDescription,
    url: absoluteUrl(locale, "/about"),
    inLanguage: locale,
    isPartOf: { "@type": "Blog", name: t.site.name, url: absoluteUrl(locale, "/"), publisher: organization },
    mainEntity: organization,
    publisher: organization,
  };
}

const LAB_URL = "https://www.liglab.fr/";

/* Who writes the blog, by role and in the first person: no name, no picture, no profile. */
export function AboutPage({ locale }: Readonly<{ locale: Locale }>) {
  const a = getDictionary(locale).about;
  const [beforeLab, afterLab] = a.labNote.split("{lab}");
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(aboutJsonLd(locale)) }} />
      <PageHero className="bl-hero" backdrop="none" title={asSentence(a.title)} lead={a.lead} linkAs={Link} />
      <Section spacing="sm">
        <div className="grid max-w-(--bl-measure) gap-5 text-body-md text-fg md:text-body-lg">
          <p className="m-0">{a.opening}</p>
          <p className="m-0">{a.log}</p>
          <p className="m-0">
            {beforeLab}
            <a href={LAB_URL} rel="noopener" className={INLINE_LINK}>
              {a.lab}
            </a>
            {afterLab}
          </p>
          <StartLine locale={locale} className="m-0 border-t border-border-default pt-5" />
        </div>
      </Section>
    </>
  );
}
