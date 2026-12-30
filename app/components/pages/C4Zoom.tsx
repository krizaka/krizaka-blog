"use client";
import { useRef, useState } from "react";
import { Button } from "@krizaka/ui/button";
import {
  type C4Node,
  childrenOf,
  INITIAL_STATE,
  LEVELS,
  type Level,
  type NodeId,
  nodesAt,
  ROOTS,
  zoomIn,
  zoomOut,
  type ZoomState,
} from "@/lib/c4-zoom";
import { FigureFrame } from "./FigureFrame";

/* A system drawn at the four levels of C4, from its context to its code: open a part to go down a level, go back up with the
   button. All data is FICTIONAL (lib/c4-zoom.ts). The level is said as it changes and takes the focus, since the button that was
   pressed is gone; the text version lists every level. */

type Labels = {
  caption: string;
  textVersion: string;
  levels: Record<Level, string>;
  nodes: Record<NodeId, { name: string; tech: string }>;
  back: string;
  zoomIn: string;
  note: string;
};

function Tree({ nodes, labels }: Readonly<{ nodes: readonly C4Node[]; labels: Labels }>) {
  return (
    <ul>
      {nodes.map(({ id }) => {
        const inside = childrenOf(id);
        return (
          <li key={id}>
            {labels.nodes[id].name} ({labels.nodes[id].tech})
            {inside.length > 0 && <Tree nodes={inside} labels={labels} />}
          </li>
        );
      })}
    </ul>
  );
}

export function C4Zoom({ labels, label }: Readonly<{ labels: Labels; label?: string }>) {
  const [state, setState] = useState(INITIAL_STATE);
  const where = useRef<HTMLOutputElement>(null);
  const level = LEVELS.indexOf(state.level) + 1;
  const go = (next: ZoomState) => {
    setState(next);
    where.current?.focus();
  };
  return (
    <FigureFrame caption={label ?? labels.caption}>
      <div className="bl-inset p-4">
        <output ref={where} tabIndex={-1} className="block">
          <strong>
            C{level} · {labels.levels[state.level]}
          </strong>{" "}
          <span className="block">{state.path.map((id) => labels.nodes[id].name).join(" › ")}</span>
        </output>
        <ul className="bl-rows">
          {nodesAt(state).map((node) => {
            const { name, tech } = labels.nodes[node.id];
            return (
              <li key={node.id} className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  <strong>{name}</strong> <span className="block text-body-sm text-fg-secondary">{tech}</span>
                </span>
                {node.zoomable && (
                  <Button
                    className="h-11"
                    onClick={() => go(zoomIn(state, node.id))}
                    aria-label={`${labels.zoomIn} ${name}`}
                  >
                    {labels.zoomIn}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
        {level > 1 && (
          <Button className="h-11" variant="outline" onClick={() => go(zoomOut(state))}>
            {labels.back}
          </Button>
        )}
        <p>{labels.note}</p>
        <details>
          <summary>{labels.textVersion}</summary>
          <Tree nodes={ROOTS} labels={labels} />
        </details>
      </div>
    </FigureFrame>
  );
}
