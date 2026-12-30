import { Section } from "@krizaka/ui/page";
import { asSentence } from "@/lib/as-sentence";
import { getDictionary, localizedPath, type Locale } from "@/lib/i18n";
import { NOTICE_ID } from "./anchors";
import { SubscribeForm } from "./SubscribeForm";

/* The form where people read: at the end of every post. The home has a link to the newsletter's page instead. */
export function NewsletterSection({ locale }: Readonly<{ locale: Locale }>) {
  const n = getDictionary(locale).newsletter;
  return (
    <Section id="subscribe" title={asSentence(n.endOfPostTitle)} layout="split" reveal={false}>
      <p className="mt-0 mb-6 max-w-[58ch] text-body-lg text-fg lg:pt-1.5">{n.endOfPostLead}</p>
      <SubscribeForm
        id="nl-post"
        submit="submitShort"
        privacyHref={`${localizedPath(locale, "/newsletter")}#${NOTICE_ID}`}
      />
    </Section>
  );
}
