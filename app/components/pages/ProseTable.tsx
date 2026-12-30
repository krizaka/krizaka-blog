import type { ReactNode } from "react";

/** A table of a text: it scrolls in its own box when it must, which the keyboard reaches; `label` names that box. `flush`: it sits in a
    figure's box, which has the lines already. */
export function ProseTable({
  label,
  flush = false,
  children,
}: Readonly<{ label: string; flush?: boolean; children: ReactNode }>) {
  return (
    <div className={flush ? "bl-table bl-flush" : "bl-table"} tabIndex={0} role="group" aria-label={label}>
      <table>{children}</table>
    </div>
  );
}
