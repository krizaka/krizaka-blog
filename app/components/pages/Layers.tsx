import { itemsOf } from "@/lib/figures";
import { FigureFrame } from "./FigureFrame";

/* <Layers label="…"><Layer tag="0" title="Foundations" note="tokens, preset" items="a | b" level="0"/>…</Layers> in a chapter: one row a
   level, the first one on top; `level` sets a child in from its parent. Props are strings. */
export type Layer = { tag?: string; title: string; note?: string; items?: string; level?: string };

const INDENT = ["", "ps-6", "ps-12"];

export function Layers({ label, layers }: Readonly<{ label: string; layers: Layer[] }>) {
  if (layers.length < 2) throw new Error(`a <Layers> has at least 2 layers: ${label}`);
  return (
    <FigureFrame caption={label} bare>
      <ol className="bl-rows border-b border-border-default">
        {layers.map((layer) => {
          const items = itemsOf(layer.items);
          return (
            <li key={`${layer.tag ?? ""}${layer.title}`}>
              <div className={INDENT[Number(layer.level ?? 0)]}>
                {layer.tag && <span className="me-2 text-body-sm text-fg-secondary">{layer.tag}</span>}
                <strong>{layer.title}</strong>
                {layer.note && <span className="mt-1 block">{layer.note}</span>}
                {items.length > 0 && (
                  <span className="mt-1 block text-body-sm text-fg-secondary">{items.join(" · ")}</span>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </FigureFrame>
  );
}
