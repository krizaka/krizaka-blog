import type { ReactNode } from "react";

/** A figure of a text: its content in a hairline box (or `bare`, when it draws its own lines), then the caption that says what it shows,
    then what else is known of it (`more`). */
export function FigureFrame({
  caption,
  bare = false,
  more,
  children,
}: Readonly<{ caption?: ReactNode; bare?: boolean; more?: ReactNode; children: ReactNode }>) {
  return (
    <figure className="bl-frame">
      <div className={bare ? undefined : "overflow-hidden rounded-lg border border-border-default bg-surface-1"}>
        {children}
      </div>
      {caption && <figcaption>{caption}</figcaption>}
      {more}
    </figure>
  );
}
