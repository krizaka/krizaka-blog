import { format, getDictionary, type Locale } from "@/lib/i18n";
import { mediaOf } from "@/lib/media";
import { FigureFrame } from "./FigureFrame";
import { ClipPlayer } from "./ClipPlayer";
import { Provenance } from "./Provenance";
import { megabytes } from "@/lib/file-weight.mjs";

/* A clip of a post, from the library: the light player, then how it was made. The sound (a music bed Sovkora made) is on the
   file; the player starts muted. */
export function Clip({
  id,
  alt,
  caption,
  locale,
}: Readonly<{
  id: string;
  alt: string;
  caption?: React.ReactNode;
  locale: Locale;
}>) {
  const m = mediaOf(id);
  if (m.kind !== "video") throw new Error(`media "${id}" is an image, use <Figure>`);
  const t = getDictionary(locale).media;
  return (
    <FigureFrame
      caption={
        <>
          {caption ?? alt}
          {m.bytes && ` · ${format(t.fileSize, { mb: megabytes(m.bytes.mp4) })}`}
        </>
      }
      more={m.made && <Provenance made={m.made} locale={locale} />}
    >
      <ClipPlayer
        poster={m.poster}
        mp4={m.mp4}
        webm={m.webm}
        width={m.width}
        height={m.height}
        blur={m.blur}
        label={format(t.videoLabel, { alt })}
      />
    </FigureFrame>
  );
}
