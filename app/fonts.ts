/* The two faces of the product register (@krizaka/ui): Plus Jakarta Sans for the titles, Atkinson Hyperlegible Next for the text —
   the files of @krizaka/fonts (SIL OFL 1.1), loaded by next/font/local (fingerprinted, with next/font's metric-adjusted
   fallback). The latin file of each family covers English and French; globals.css puts them in the token roles (--kz-font-*).
   Code is set in the system's monospace: no file. The arguments must be literals, relative to this file. */
import localFont from "next/font/local";

export const textFace = localFont({
  src: "../node_modules/@krizaka/fonts/files/web/atkinson-hyperlegible-next-latin-wght.woff2",
  weight: "400 700",
  variable: "--font-kz-text",
  display: "optional",
});
export const displayFace = localFont({
  src: "../node_modules/@krizaka/fonts/files/web/plus-jakarta-sans-latin-wght.woff2",
  weight: "500 800",
  variable: "--font-kz-display",
  display: "optional",
});
