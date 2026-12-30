import type { ReactNode } from "react";
import { ThemeProvider, ThemeScript } from "@krizaka/ui/theme";
import { SkipLink } from "@krizaka/ui/skip-link";
import { MotionObserver } from "@krizaka/ui/motion";
import { cn } from "@krizaka/ui/cn";
import { getDictionary, type Locale } from "@/lib/i18n";
import { clientMessages } from "@/lib/client-messages";
import { postsOf, translationOf } from "@/lib/posts";
import { REGISTER_SCRIPT } from "@/lib/offline-core.mjs";
import { MEDIA_CDN_URL } from "@/lib/site";
import { displayFace, textFace } from "../fonts";
import { I18nProvider } from "./I18nProvider";
import { RoutePageTransition } from "./RoutePageTransition";
import SiteFooter from "./SiteFooter";
import { ThemeColor } from "./SiteTheme";
import TopBar from "./TopBar";
import "@krizaka/ui/blocks.css";
import "../globals.css";

/* The root of one language (the two root layouts, app/(en) and app/fr, are this): the document in the product register
   (`data-surface`, no brand class: the company's blue ink), its two faces, the theme (the system's until the reader chooses,
   persisted as `kz-theme`, no flash), the bar, the page, the footer. */
export default function SiteRoot({ locale, children }: Readonly<{ locale: Locale; children: ReactNode }>) {
  const t = getDictionary(locale);
  /* The posts the language switch can land on in the other language (read at build, a few dozen slugs). */
  const translated = postsOf(locale)
    .filter((p) => translationOf(p))
    .map((p) => p.slug);
  return (
    <html
      lang={locale}
      data-surface="product"
      className={cn(textFace.variable, displayFace.variable, "h-full")}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <head>
        <ThemeScript defaultMode="system" />
        {/* The pictures come from the media CDN: open the connection with the page, not after it. */}
        <link rel="preconnect" href={MEDIA_CDN_URL} />
      </head>
      <body className="flex min-h-dvh flex-col antialiased">
        <ThemeProvider defaultMode="system">
          <ThemeColor />
          <MotionObserver />
          <I18nProvider locale={locale} messages={clientMessages(t)}>
            <SkipLink href="#main">{t.bar.skip}</SkipLink>
            <TopBar translated={translated} />
            <main id="main" className="flex-1">
              <RoutePageTransition>{children}</RoutePageTransition>
            </main>
            <SiteFooter locale={locale} />
          </I18nProvider>
          {/* The service worker (reading offline, krizaka-blog#211): registered once the page has loaded; none in the private preview build. */}
          {!process.env.APP_PREVIEW_PATH && <script dangerouslySetInnerHTML={{ __html: REGISTER_SCRIPT }} />}
        </ThemeProvider>
      </body>
    </html>
  );
}
