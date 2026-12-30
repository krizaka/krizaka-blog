import Link from "next/link";
import { org } from "@krizaka/org";
import { Button } from "@krizaka/ui/button";
import { DescriptionList } from "@krizaka/ui/description-list";
import { Section } from "@krizaka/ui/page";
import { PageHero } from "@krizaka/ui/page-hero";
import { asSentence } from "@/lib/as-sentence";
import { getDictionary, localizedPath, type Locale } from "@/lib/i18n";
import { jsonLd } from "@/lib/json-ld";
import { absoluteUrl } from "@/lib/seo";
import { KRIZAKA_URL, ORGANIZATION_ID } from "@/lib/site";
import { INLINE_LINK } from "../inline-link";
import { FORM_ID, NOTICE_ID } from "./anchors";
import { SubscribeForm } from "./SubscribeForm";

/* /newsletter/: what it is, what is kept and why (Loi 25), then the form: the reader knows what is kept before giving an
   address, so the first screen holds a link to the form and no field. The landing pages of the e-mail links are a title, a
   sentence and one way on, a plain link that works without JavaScript. Leaving is the one-click link of every e-mail: there is
   no other form. */

/** A page of the newsletter for search engines: a WebPage of the blog, published by the Organization. */
export function newsletterJsonLd(locale: Locale, path: string, name: string, description: string) {
  const t = getDictionary(locale);
  const organization = { "@type": "Organization", "@id": ORGANIZATION_ID, name: "Krizaka", url: KRIZAKA_URL };
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name,
    description,
    url: absoluteUrl(locale, path),
    inLanguage: locale,
    isPartOf: { "@type": "Blog", name: t.site.name, url: absoluteUrl(locale, "/"), publisher: organization },
    publisher: organization,
  };
}

/** A sentence of the notice: its `{contact}`, when it has one, is the link to the company's contact page. */
function NoticeText({ text, contact }: Readonly<{ text: string; contact: string }>) {
  const [before, after] = text.split("{contact}");
  if (after === undefined) return text;
  return (
    <>
      {before}
      <a href={contact} className={INLINE_LINK}>
        {contact.replace("https://", "")}
      </a>
      {after}
    </>
  );
}

export function NewsletterPage({ locale }: Readonly<{ locale: Locale }>) {
  const { newsletter: n, subscribe } = getDictionary(locale);
  const contact = org.contact.page[locale];
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(newsletterJsonLd(locale, "/newsletter", n.title, n.lead)) }}
      />
      <PageHero className="bl-hero" title={asSentence(n.title)} lead={n.lead} backdrop="none">
        <p className="m-0 text-body-md">
          <a href={`#${FORM_ID}`} className={`inline-flex min-h-11 items-center font-semibold ${INLINE_LINK}`}>
            {subscribe.submit}
          </a>
        </p>
      </PageHero>
      <Section id={NOTICE_ID} title={asSentence(n.privacyTitle)} layout="split" reveal={false}>
        {/* The pairs take the page's reading size and the hairlines of the family's rows, the term above its sentence. */}
        <DescriptionList
          className="gap-0 divide-y divide-border-default border-y border-border-default [&_dd]:mt-1.5 [&_dd]:max-w-[62ch] [&_dd]:text-body-md [&_dt]:text-body-sm [&>div]:py-4"
          items={n.privacy.map(({ term, text }) => ({ term, details: <NoticeText text={text} contact={contact} /> }))}
        />
      </Section>
      <Section id={FORM_ID} title={asSentence(n.formTitle)} layout="split" reveal={false}>
        {/* The address the old links carry. */}
        <div id="subscribe" className="lg:pt-1.5">
          <SubscribeForm id="nl-page" submit="submit" privacyHref={`#${NOTICE_ID}`} />
        </div>
      </Section>
    </>
  );
}

export type NewsletterStatus = "confirmed" | "expired" | "unsubscribed" | "link-invalid";

export function NewsletterStatusPage({ locale, status }: Readonly<{ locale: Locale; status: NewsletterStatus }>) {
  const n = getDictionary(locale).newsletter;
  const home = { href: localizedPath(locale, "/"), label: n.backToBlog };
  const form = `${localizedPath(locale, "/newsletter")}#${FORM_ID}`;
  const { title, lead, next } = {
    confirmed: { title: n.confirmedTitle, lead: n.confirmedLead, next: home },
    expired: { title: n.expiredTitle, lead: n.expiredLead, next: { href: form, label: n.newLink } },
    unsubscribed: { title: n.unsubscribedTitle, lead: n.unsubscribedLead, next: { href: form, label: n.resubscribe } },
    "link-invalid": { title: n.invalidTitle, lead: n.invalidLead, next: home },
  }[status];
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(newsletterJsonLd(locale, `/newsletter/${status}`, title, lead)) }}
      />
      <PageHero className="bl-hero" title={asSentence(title)} lead={lead} backdrop="none">
        <div>
          <Button asChild variant="primary" size="lg">
            <Link href={next.href}>{next.label}</Link>
          </Button>
        </div>
      </PageHero>
    </>
  );
}
