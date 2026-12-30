import { family } from "@krizaka/org";
import { ProductLogo, type MarkId } from "@krizaka/ui";
import { familyLabels } from "@krizaka/ui/sites";
import { getDictionary, type Locale } from "@/lib/i18n";

/* Stand-in for the family strip of @krizaka/ui (gap S1): this file leaves when krizaka-internal#8092 releases it.
   The members that have a mark, each with its mark and its name; under them the sites that wear the Krizaka mark, in words, the
   blog as plain text. Names and addresses are the org's. A server component: the org's settings stay out of the browser. */

type Member = (typeof family)[number];
const MARKS: readonly MarkId[] = ["krizaka", "sovkora", "verikora", "folioviv", "kridoc", "agents"];
const hasMark = (member: Member): member is Member & { id: MarkId } => (MARKS as readonly string[]).includes(member.id);

const MARKED = family.filter(hasMark);
const LIBRARIES = family.filter((member) => member.kind === "library");

const ITEM = "inline-flex min-h-11 min-w-11 items-center gap-2 text-body-sm";
const LINK = `${ITEM} rounded-sm text-fg-secondary no-underline hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-ring`;

export default function FamilyStrip({ locale }: Readonly<{ locale: Locale }>) {
  const { bar, footer } = getDictionary(locale);
  return (
    <nav
      aria-label={familyLabels[locale].family}
      className="w-full min-w-0 border-b border-border-default pb-2 lg:col-span-full"
      data-family-strip
    >
      <ul className="m-0 flex list-none flex-wrap gap-x-7 gap-y-0 p-0">
        {MARKED.map((member) => (
          <li key={member.id}>
            <a href={member.urls.site ?? undefined} className={LINK}>
              <ProductLogo id={member.id} size={20} animated={false} />
              {member.name}
            </a>
          </li>
        ))}
      </ul>
      <ul aria-label={footer.wearers} className="m-0 flex list-none flex-wrap gap-x-6 gap-y-0 p-0">
        <li>
          <span aria-current="page" className={`${ITEM} text-fg`}>
            {bar.name}
          </span>
        </li>
        {LIBRARIES.map((member) => (
          <li key={member.id}>
            <a href={member.urls.site ?? undefined} className={LINK}>
              {member.name}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
