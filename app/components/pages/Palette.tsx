import { getDictionary, type Locale } from "@/lib/i18n";
import { PALETTE_BRANDS, PALETTE_THEMES, type PaletteSwatch, paletteSwatches } from "@/lib/palette";
import { FigureFrame } from "./FigureFrame";
import { ProseTable } from "./ProseTable";

/* <Palette label/> in a post: each product's accent, dark and light, as the tokens resolve it (lib/palette.ts): a table of the values and
   their WCAG ratios. Each swatch is on its theme's own page colour, so the pair is the real one, whatever the reader's theme. The colours
   are data from @krizaka/tokens, never typed here. */

/** The words of the figure, given by the post (MDX props are strings). */
export type PaletteWords = {
  dark: string;
  light: string;
  fill: string;
  text: string;
  fillRatio: string;
  textRatio: string;
};

const NAMES: Record<(typeof PALETTE_BRANDS)[number], string> = {
  krizaka: "Krizaka",
  verikora: "Verikora",
  folioviv: "Folioviv",
  sovkora: "Sovkora",
};

function Swatch({ swatch, words }: Readonly<{ swatch: PaletteSwatch; words: PaletteWords }>) {
  return (
    <span
      aria-hidden="true"
      className="mb-2 flex flex-wrap items-center gap-2 rounded-md border border-border-default p-2 text-body-sm"
      style={{ background: swatch.page }}
    >
      <span className="rounded-sm px-2 py-1" style={{ background: swatch.accent, color: swatch.onAccent }}>
        {words.fill}
      </span>
      <span style={{ color: swatch.accentText }}>{words.text}</span>
    </span>
  );
}

export function Palette({ label, locale, words }: Readonly<{ label: string; locale: Locale; words: PaletteWords }>) {
  const t = getDictionary(locale);
  const swatches = paletteSwatches();
  const number = new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return (
    <FigureFrame caption={label} bare>
      <ProseTable label={t.post.table}>
        <thead>
          <tr>
            <th scope="col">{t.palette.product}</th>
            {PALETTE_THEMES.map((theme) => (
              <th key={theme} scope="col">
                {words[theme]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {PALETTE_BRANDS.map((brand) => (
            <tr key={brand}>
              <th scope="row">{NAMES[brand]}</th>
              {swatches
                .filter((swatch) => swatch.brand === brand)
                .map((swatch) => (
                  <td key={swatch.theme}>
                    <Swatch swatch={swatch} words={words} />
                    <span className="block">
                      <code>{swatch.accent}</code> {words.fillRatio} {number.format(swatch.fill)}:1
                    </span>
                    <span className="block">
                      <code>{swatch.accentText}</code> {words.textRatio} {number.format(swatch.text)}:1
                    </span>
                  </td>
                ))}
            </tr>
          ))}
        </tbody>
      </ProseTable>
    </FigureFrame>
  );
}
