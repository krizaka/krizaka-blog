/* What an Open Graph card shows, on plain paper: the title and, under it, the mark and the blog's name; beside them the page's
   cover with no word laid on it (founder, 2026-12-29). A page without a cover has the words only. Drawn by lib/og.tsx. */
import { INK, PAPER } from "./paper.ts";
import { OG_HEIGHT, OG_WIDTH } from "./og-cover.ts";

export const OG_FACE = "Plus Jakarta Sans";
const EDGE = 64;

export type CardPicture = Readonly<{ url: string; width: number; height: number }>;
type OgCardProps = { title: string; site: string; mark: string; picture?: CardPicture };

/** The title's size: beside a picture the column is narrow; alone it has the card's width. */
function titleSize(length: number, beside: boolean): number {
  if (beside) return length > 60 ? 40 : 48;
  return length > 60 ? 64 : 80;
}

export function OgCard({ title, site, mark, picture }: Readonly<OgCardProps>) {
  return (
    <div
      style={{
        width: OG_WIDTH,
        height: OG_HEIGHT,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 48,
        padding: EDGE,
        background: PAPER.light,
        color: INK.title,
        fontFamily: OG_FACE,
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          flex: 1,
          height: "100%",
          justifyContent: "space-between",
        }}
      >
        <div
          style={{
            display: "flex",
            fontSize: titleSize(title.length, !!picture),
            fontWeight: 700,
            lineHeight: 1.15,
            letterSpacing: "-0.02em",
          }}
        >
          {title}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <img src={mark} width={56} height={56} alt="" />
          <div style={{ display: "flex", fontSize: 30, fontWeight: 700, color: INK.secondary }}>{site}</div>
        </div>
      </div>
      {picture ? <img src={picture.url} width={picture.width} height={picture.height} alt="" /> : null}
    </div>
  );
}
