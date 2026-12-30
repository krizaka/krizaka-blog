import type { ReactNode } from "react";

/** A table of a text: it scrolls in its own box when it must, which the keyboard reaches; `label` names that box. `flush`: it sits in a
    figure's box, which has the lines already. `stacked`: on a phone each row sets its heading on a line of its own, above its cells, so
    the table never scrolls there. */
export function ProseTable({
  label,
  flush = false,
  stacked = false,
  children,
}: Readonly<{ label: string; flush?: boolean; stacked?: boolean; children: ReactNode }>) {
  const look = ["bl-table", flush && "bl-flush", stacked && "bl-stacked"].filter(Boolean).join(" ");
  return (
    <figure className={look} tabIndex={0} aria-label={label}>
      <table>{children}</table>
    </figure>
  );
}
