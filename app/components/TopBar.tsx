"use client";

/* The bar of every page: @krizaka/ui's NavBar with the mark and « Blog » (the way home), the blog's three places (the chapters,
   the basics, the newsletter), the theme and the language. On a phone the panel holds the same links and preferences. No feed,
   no search, no repository: the footer carries the rest. Rendered by SiteRoot, and by the 404 once per language. */

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ProductLogo } from "@krizaka/ui";
import { languageNames } from "@krizaka/ui/language-switch";
import { NavBar } from "@krizaka/ui/nav-bar";
import { Page } from "@krizaka/ui/page";
import { ThemeToggle } from "@krizaka/ui/theme";
import { HOME_SECTIONS } from "@/lib/home-sections";
import { LOCALES, languageSwitchPath, localizedPath, splitLocale } from "@/lib/locale";
import { useI18n } from "./I18nProvider";

type TopBarProps = {
  /** The slugs of the posts that exist in both languages, so the switch keeps the reader on the same post. */
  translated: readonly string[];
  /** The 404: its address is no page, so the switch leads to the other language's home. */
  missing?: boolean;
};

export default function TopBar({ translated, missing = false }: Readonly<TopBarProps>) {
  const { locale, t } = useI18n();
  const b = t.bar;
  const { path } = splitLocale(usePathname() ?? "/");
  const home = localizedPath(locale, "/");
  const page = missing || path === "/" ? "/" : path.replace(/\/$/, "");
  const onHome = page === "/" && !missing;
  const newsletter = localizedPath(locale, "/newsletter");
  /* Each language lands on the same page in it (a post on its translation), else on that language's home. */
  const languages = LOCALES.map((code) => ({
    code,
    name: languageNames[code] ?? code,
    href: code === locale ? localizedPath(code, page) : languageSwitchPath(code, page, translated),
  }));
  /* On the home a section is an anchor of the page; elsewhere the home, then its section. */
  const section = (id: string) => (onHome ? `#${id}` : `${home}#${id}`);
  const links = [
    { href: section(HOME_SECTIONS.chapters), label: b.chapters, active: false },
    { href: section(HOME_SECTIONS.basics), label: b.basics, active: false },
    { href: newsletter, label: b.newsletter, active: page === "/newsletter" },
  ];
  const theme = <ThemeToggle variant="ghost" label={b.theme} className="size-11" />;
  /* A plain link, not the router's: the other language is another document, themed before its first paint. */
  const language = <NavBar.Language label={b.language} current={locale} languages={languages} />;

  return (
    <Page className="sticky top-3 z-40 pt-3 [view-transition-name:site-bar]">
      <NavBar.Root label={b.aria} compactAfter={false} className="kz-site-bar max-w-none">
        <NavBar.Brand asChild>
          <Link href={home} aria-label={b.home}>
            <ProductLogo id="krizaka" size={24} animated={false} />
            {b.name}
          </Link>
        </NavBar.Brand>
        <NavBar.Items>
          {links.map(({ href, label, active }) => (
            <NavBar.Link key={href} asChild active={active} className="h-11">
              <Link href={href}>{label}</Link>
            </NavBar.Link>
          ))}
        </NavBar.Items>
        <NavBar.Actions>
          <span className="hidden items-center gap-1 md:inline-flex">
            {theme}
            {language}
          </span>
          <NavBar.Mobile openLabel={b.open} closeLabel={b.close}>
            {links.map(({ href, label, active }) => (
              <NavBar.MobileLink key={href} asChild active={active}>
                <Link href={href}>{label}</Link>
              </NavBar.MobileLink>
            ))}
            <NavBar.MobilePreferences label={b.preferences}>
              {theme}
              {language}
            </NavBar.MobilePreferences>
          </NavBar.Mobile>
        </NavBar.Actions>
      </NavBar.Root>
    </Page>
  );
}
