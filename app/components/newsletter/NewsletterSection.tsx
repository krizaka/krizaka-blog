import { Section } from "@krizaka/ui/page";
import { asSentence } from "@/lib/as-sentence";
import { getDictionary, localizedPath, type Locale } from "@/lib/i18n";
import { NOTICE_ID } from "./anchors";
import { SubscribeForm } from "./SubscribeForm";

/* The form where people read: on the home under the latest posts, and at the end of every post. */
export function NewsletterSection({ locale, where }: Readonly<{ locale: Locale; where: "home" | "post" }>) {
  const n = getDictionary(locale).newsletter;
  const { title, lead } = {
    home: { title: n.homeTitle, lead: n.homeLead },
    post: { title: n.endOfPostTitle, lead: n.endOfPostLead },
  }[where];
  return (
    <Section id="subscribe" title={asSentence(title)} layout="split" reveal={false}>
      <p className="mt-0 mb-6 max-w-[58ch] text-body-lg text-fg lg:pt-1.5">{lead}</p>
      <SubscribeForm
        id={`nl-${where}`}
        submit="submitShort"
        privacyHref={`${localizedPath(locale, "/newsletter")}#${NOTICE_ID}`}
      />
    </Section>
  );
}
