/* The Open Graph image of a page (and of the site): 1200×630, drawn at build with next/og from lib/og-card.tsx. The mark is
   @krizaka/ui's ProductLogo, rendered still by scripts/gen-favicon.mjs; the face Plus Jakarta Sans from @krizaka/fonts. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { getDictionary, type Locale } from "./i18n";
import { mediaOf, hasMedia } from "./media";
import { OG_FACE, OgCard, type CardPicture } from "./og-card";
import { OG_HEIGHT, OG_WIDTH, PICTURE_BOX, widestSource } from "./og-cover.ts";

const font = (name: string) => readFileSync(join(process.cwd(), "node_modules/@krizaka/fonts/files/native", name));

const markDataUrl = () =>
  `data:image/svg+xml;base64,${readFileSync(join(process.cwd(), ".cache/og-mark.svg")).toString("base64")}`;

/** The page's cover, fitted whole into its box and turned into a JPEG data URL the renderer reads (it does not read WebP).
    Undefined when the page has no cover or the file cannot be fetched: the card then has its words only. */
async function pictureOf(coverId?: string): Promise<CardPicture | undefined> {
  if (!coverId || !hasMedia(coverId)) return undefined;
  try {
    const res = await fetch(widestSource(mediaOf(coverId)));
    if (!res.ok) return undefined;
    const sharp = (await import("sharp")).default;
    /* Drawn at twice its box: the title beside it is sharp, the picture is too. */
    const { data, info } = await sharp(Buffer.from(await res.arrayBuffer()))
      .resize(PICTURE_BOX.width * 2, PICTURE_BOX.height * 2, { fit: "inside" })
      .jpeg({ quality: 82 })
      .toBuffer({ resolveWithObject: true });
    return {
      url: `data:image/jpeg;base64,${data.toString("base64")}`,
      width: Math.round(info.width / 2),
      height: Math.round(info.height / 2),
    };
  } catch {
    return undefined;
  }
}

export async function ogImage(locale: Locale, title?: string, coverId?: string) {
  const { site } = getDictionary(locale);
  return new ImageResponse(
    <OgCard title={title ?? site.tagline} site={site.name} mark={markDataUrl()} picture={await pictureOf(coverId)} />,
    {
      width: OG_WIDTH,
      height: OG_HEIGHT,
      fonts: [{ name: OG_FACE, data: font("PlusJakartaSans-Bold.ttf"), weight: 700 }],
    },
  );
}
