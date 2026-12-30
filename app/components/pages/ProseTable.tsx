import type { ReactNode } from "react";

/** A table of a text: it scrolls in its own box when it must, which the keyboard reaches; `label` names that box. `stacked`: on a phone
    each row sets its heading on a line of its own, above its cells, so the table never scrolls there. */
export function ProseTable({
  label,
  stacked = false,
  children,
}: Readonly<{ label: string; stacked?: boolean; children: ReactNode }>) {
  return (
    <figure className={stacked ? "bl-table bl-stacked" : "bl-table"} tabIndex={0} aria-label={label}>
      <table>{children}</table>
    </figure>
  );
}
