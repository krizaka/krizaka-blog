import { itemsOf } from "@/lib/figures";
import { FigureFrame } from "./FigureFrame";

/* <Split label="…"><Side title="Before" items="a | b"/><Side title="After" items="c | d"/></Split> in a chapter: two or three lists in one
   box, side by side, one under the other on a phone. Props are strings. */
export type SplitSide = { title: string; items?: string };

export function Split({ label, sides }: Readonly<{ label: string; sides: SplitSide[] }>) {
  if (sides.length < 2 || sides.length > 3) throw new Error(`a <Split> has 2 or 3 sides: ${label}`);
  return (
    <FigureFrame caption={label}>
      <div className="grid gap-x-10 gap-y-6 p-6 sm:grid-cols-2">
        {sides.map((side) => (
          <div key={side.title} className="min-w-0">
            <p className="m-0 font-display text-title-md">{side.title}</p>
            <ul className="bl-rows mt-3">
              {itemsOf(side.items).map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </FigureFrame>
  );
}
