import type { Metadata } from "next";
import { Button } from "@krizaka/ui/button";
import { cn } from "@krizaka/ui/cn";
import { ErrorPage } from "@krizaka/ui/error-page";
import { SkipLink } from "@krizaka/ui/skip-link";
import { ThemeProvider, ThemeScript } from "@krizaka/ui/theme";
import { clientMessages } from "@/lib/client-messages";
import { getDictionary, LOCALES, localizedPath, type Locale } from "@/lib/i18n";
import { I18nProvider } from "./components/I18nProvider";
import SiteFooter from "./components/SiteFooter";
import { ThemeColor } from "./components/SiteTheme";
import TopBar from "./components/TopBar";
import "@krizaka/ui/blocks.css";
import { displayFace, textFace } from "./fonts";
import "./globals.css";

/* The export has one 404.html for both languages (the two root layouts bypass layout.tsx), so it holds the page twice: the bar,
   the message, the one way back and the footer in English, then in French. A line of script before the first paint keeps the
   language of the address (/fr/…, /en/…), else the browser's; without script both are read, one after the other. */
export const metadata: Metadata = { title: "404 — Krizaka Blog", robots: { index: false } };

const READ_ONE_LANGUAGE = `(function(){var a=/^\\/(en|fr)(?=\\/|$)/.exec(location.pathname),l=a?a[1]:/^fr/i.test(navigator.language||"")?"fr":"en",h=document.documentElement;h.lang=l;h.setAttribute("data-reads",l)})()`;

function Missing({ locale }: Readonly<{ locale: Locale }>) {
  const t = getDictionary(locale);
  const { title, body, lead, back } = t.notFound;
  const main = `main-${locale}`;
  return (
    <div lang={locale} data-language={locale} className="flex min-h-dvh flex-col">
      <I18nProvider locale={locale} messages={clientMessages(t)}>
        <SkipLink href={`#${main}`}>{t.bar.skip}</SkipLink>
        <TopBar translated={[]} missing />
        <main id={main} className="flex-1">
          {/* Gap B8 (S8): the library centres the page around a bird; from the left edge, until krizaka-internal#8094. */}
          <ErrorPage
            className="bl-missing"
            code="404"
            title={`${title}.`}
            text={`${body} ${lead}`}
            actions={
              <Button asChild variant="primary" size="lg" className="mt-6">
                <a href={localizedPath(locale, "/")}>{back}</a>
              </Button>
            }
          />
        </main>
        <SiteFooter locale={locale} />
      </I18nProvider>
    </div>
  );
}

export default function GlobalNotFound() {
  return (
    <html
      lang="en"
      data-surface="product"
      className={cn(textFace.variable, displayFace.variable)}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: READ_ONE_LANGUAGE }} />
        <ThemeScript defaultMode="system" />
      </head>
      <body>
        <ThemeProvider defaultMode="system">
          <ThemeColor />
          {LOCALES.map((locale) => (
            <Missing key={locale} locale={locale} />
          ))}
        </ThemeProvider>
      </body>
    </html>
  );
}
