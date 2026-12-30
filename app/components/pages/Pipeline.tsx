import { FigureFrame } from "./FigureFrame";
import { Pairs } from "./Pairs";

/* <Pipeline label="…"><Stage title="…" note="…">the long version</Stage>…</Pipeline> in a chapter: the steps in their order, each with its
   sentence. Props are strings. */
export type PipelineStage = { title: string; note?: string; text?: string };

export function Pipeline({ label, stages }: Readonly<{ label: string; stages: PipelineStage[] }>) {
  return (
    <FigureFrame caption={label} bare>
      <Pairs
        items={stages.map((stage) => ({
          term: stage.note ? `${stage.title} (${stage.note})` : stage.title,
          details: stage.text,
        }))}
      />
    </FigureFrame>
  );
}
