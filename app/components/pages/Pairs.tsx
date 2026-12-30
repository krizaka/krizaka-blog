import type { ReactNode } from "react";
import { DescriptionList } from "@krizaka/ui/description-list";

/* `DescriptionList` stacked is made for a details panel: the pairs take the page's reading sizes and the hairlines of the other rows. */
const ROWS =
  "gap-0 divide-y divide-border-default border-y border-border-default [&>div]:py-3 [&_dd]:mt-1 [&_dd]:text-body-md [&_dt]:text-body-sm";

/** Names and what is said of each, one pair a row. */
export function Pairs({ items }: Readonly<{ items: readonly { term: ReactNode; details: ReactNode }[] }>) {
  return <DescriptionList className={ROWS} items={items.map((item, i) => ({ id: `pair-${i}`, ...item }))} />;
}
