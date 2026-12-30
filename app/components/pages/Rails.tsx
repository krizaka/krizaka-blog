import { format, getDictionary, type Locale } from "@/lib/i18n";
import { railState, wagonsOf, type RailSpec } from "@/lib/rails";
import { FigureFrame } from "./FigureFrame";
import { Pairs } from "./Pairs";

/* <Rails label="…"><Rail name="Produit A" state="frozen" wagons="fix(main):fix | PR 1:wait"/><Beat>…</Beat></Rails> in a chapter: each line
   of work with what waits on it and its state in words, then what happens, one numbered beat after the other. Props are strings. */
export function Rails({
  label,
  rails,
  beats,
  locale,
}: Readonly<{ label: string; rails: RailSpec[]; beats: string[]; locale: Locale }>) {
  const t = getDictionary(locale).rails;
  if (beats.length < 2) throw new Error(`a <Rails> tells what happens in at least two <Beat>: ${label}`);
  return (
    <FigureFrame caption={label} bare>
      <Pairs
        items={rails.map((rail) => ({
          term: [rail.name, rail.station, railState(rail.state) === "frozen" && t.frozen].filter(Boolean).join(" · "),
          details: wagonsOf(rail.wagons)
            .map((wagon) => format(t.wagon, { wagon: wagon.label, state: t.states[wagon.state] }))
            .join(" · "),
        }))}
      />
      <ol>
        {beats.map((beat) => (
          <li key={beat}>{beat}</li>
        ))}
      </ol>
    </FigureFrame>
  );
}
