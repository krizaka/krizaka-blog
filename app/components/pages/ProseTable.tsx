import type { ReactNode } from "react";

/** A table of a text: it scrolls in its own box when it must, which the keyboard reaches; `label` names that box. */
export function ProseTable({ label, children }: Readonly<{ label: string; children: ReactNode }>) {
  return (
    <div className="bl-table" tabIndex={0} role="group" aria-label={label}>
      <table>{children}</table>
    </div>
  );
}
