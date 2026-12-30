import { isValidElement, type ComponentProps, type ReactElement, type ReactNode } from "react";
import { CodeBlock } from "@krizaka/ui/code-block";
import { TabsContent, TabsList, TabsRoot, TabsTrigger } from "@krizaka/ui/tabs";
import { getDictionary, type Locale } from "@/lib/i18n";
import { modelUrl } from "@/lib/models";
import { Clip } from "./Clip";
import { Figure } from "./Figure";
import { IssueCurve } from "./IssueCurve";
import { Palette, type PaletteWords } from "./Palette";
import { FigureFrame } from "./FigureFrame";
import { Pairs } from "./Pairs";
import { Pipeline } from "./Pipeline";
import { ProseTable } from "./ProseTable";
import { Rails } from "./Rails";
import { Split } from "./Split";
import { Layers } from "./Layers";
import { Bars } from "./Bars";
import { Utilization } from "./Utilization";
import { Train } from "./Train";
import { TeamBoard } from "./TeamBoard";
import { MouloudPlate } from "./MouloudPlate";
import { CockpitTour } from "./CockpitTour";
import { C4Zoom } from "./C4Zoom";
import { ArchitectureView } from "./ArchitectureView";
import { RunCases, RunConsole } from "./RunProof";
import { trainFrames } from "@/lib/train-sim";
import { BOARD } from "@/lib/team-board";
import { Sketch, SketchPair, type SketchLegendItem } from "@krizaka/ui/sketch";
import { drawingProblems, legendFor, legendProblems, sketchOf } from "@/lib/sketches";

type RailProps = { name: string; state?: string; station?: string; wagons: string };

/** The text of a fenced block as MDX hands it over: `<pre><code className="language-x">text</code></pre>`. */
function fenced(children: ReactNode): { code: string; language?: string } | undefined {
  if (!isValidElement(children)) return undefined;
  const el = children as ReactElement<{ className?: string; children?: ReactNode }>;
  if (typeof el.props.children !== "string") return undefined;
  const language = el.props.className?.match(/language-([\w-]+)/)?.[1];
  return { code: el.props.children.replace(/\n$/, ""), language };
}

/** The plain text of a node: a step's or a case's words arrive as MDX children. */
export function textOf(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement(node)) return textOf((node as ReactElement<{ children?: ReactNode }>).props.children);
  return "";
}

/** The props of the children of a given component, in order (`<Step title>` inside `<Steps>`, `<Case …/>` inside `<Compare>`). */
export function childProps<P>(children: ReactNode): P[] {
  const out: P[] = [];
  const walk = (node: ReactNode) => {
    if (Array.isArray(node)) node.forEach(walk);
    else if (isValidElement(node)) out.push((node as ReactElement<P>).props);
  };
  walk(children);
  return out;
}

/** What a table of the text is called where a page names its parts: its columns, which tell it from the next one. */
function columnsOf(table: ReactNode): string {
  type Holder = { children?: ReactNode };
  const [head] = childProps<Holder>(table);
  const cells = childProps<Holder>(head?.children).flatMap((row) => childProps<Holder>(row.children));
  return cells
    .map((cell) => textOf(cell.children).trim())
    .filter(Boolean)
    .join(", ");
}

/* What the MDX of a text may use. A block made of words reads as the text around it (krizaka-internal#8123): a list, a table or a figure in
   `FigureFrame`, its words in the page and nothing that moves. Props are strings: next-mdx-remote drops the rest. */
export function mdxComponentsFor(locale: Locale) {
  const d = getDictionary(locale);
  const t = d.post;
  return {
    /* The merge train played from the simulation (lib/train-sim.ts): <Train label?/>. Interactive, still under reduced motion. */
    Train: ({ label }: { label?: string }) => <Train frames={trainFrames()} labels={d.train} label={label} />,
    /* The « équipe » board of the cockpit on simulated data (lib/team-board.ts): <TeamBoard label?/>. A fact lifts « non prouvé ». */
    TeamBoard: ({ label }: { label?: string }) => <TeamBoard board={[...BOARD]} labels={d.board} label={label} />,
    /* Mouloud's specimen portrait, the grey parrot that pilots: <Mouloud label?/>. */
    Mouloud: ({ label }: { label?: string }) => <MouloudPlate labels={d.mouloud} label={label} />,
    /* The cockpit's screens grouped and clickable (lib/cockpit-tour.ts): <CockpitTour label?/>. Click a screen to see its mock. */
    CockpitTour: ({ label }: { label?: string }) => <CockpitTour labels={d.cockpitTour} label={label} />,
    /* C4 architecture zoom on a fictional system (lib/c4-zoom.ts): <C4Zoom label?/>. Click to drill from C1 to C4. */
    C4Zoom: ({ label }: { label?: string }) => <C4Zoom labels={d.c4Zoom} label={label} />,
    /* One view of a checked architecture model (lib/architecture.json, scripts/gen-architecture.mjs): <Architecture view label description?/>: the label is the short title (80 characters at most), the description the sentence. */
    Architecture: ({ view, label, description }: { view: string; label: string; description?: string }) => (
      <ArchitectureView view={view} label={label} description={description} locale={locale} labels={d.architecture} />
    ),
    /* A real run from its proof (content/proofs, scripts/proofs.mjs): <RunConsole proof/> is its log, <RunCases proof/> each PR's figures. */
    RunConsole: ({ proof }: { proof: string }) => <RunConsole proof={proof} locale={locale} />,
    RunCases: ({ proof }: { proof: string }) => <RunCases proof={proof} locale={locale} />,
    pre: ({ children, ...rest }: ComponentProps<"pre">) => {
      const block = fenced(children);
      return block ? (
        <CodeBlock
          className="bl-code"
          code={block.code}
          language={block.language}
          copyLabel={t.copy}
          copiedLabel={t.copiedCode}
        />
      ) : (
        <pre {...rest}>{children}</pre>
      );
    },
    /* The key figures of a passage: <Numbers><Num value label hint?/></Numbers>. */
    Numbers: ({ children }: { children: ReactNode }) => (
      <Pairs
        items={childProps<{ value: string; label: string; hint?: string }>(children).map((num) => ({
          term: num.value,
          details: [num.label, num.hint].filter(Boolean).join(", "),
        }))}
      />
    ),
    Num: () => null,
    /* <Steps><Step title>…</Step></Steps>: what to do, in order. */
    Steps: ({ children }: { children: ReactNode }) => (
      <ol>
        {childProps<{ title: string; children?: ReactNode }>(children).map((step) => (
          <li key={step.title}>
            <strong>{step.title}</strong>
            {textOf(step.children).trim() && <span className="block">{textOf(step.children).trim()}</span>}
          </li>
        ))}
      </ol>
    ),
    Step: () => null,
    /* <Compare label topic before after><Case topic before after [beforeDetail afterDetail]/></Compare>: the same questions, before and after. */
    Compare: ({
      label,
      topic,
      before,
      after,
      children,
    }: {
      label: string;
      topic: string;
      before: string;
      after: string;
      children: ReactNode;
    }) => (
      <FigureFrame caption={label} bare>
        <ProseTable label={label} stacked>
          <thead>
            <tr>
              {[topic, before, after].map((head) => (
                <th key={head} scope="col">
                  {head}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {childProps<{
              topic: string;
              before: string;
              after: string;
              beforeDetail?: string;
              afterDetail?: string;
            }>(children).map((row) => (
              <tr key={row.topic}>
                <th scope="row">{row.topic}</th>
                <td>{[row.before, row.beforeDetail].filter(Boolean).join(" ")}</td>
                <td>{[row.after, row.afterDetail].filter(Boolean).join(" ")}</td>
              </tr>
            ))}
          </tbody>
        </ProseTable>
      </FigureFrame>
    ),
    Case: () => null,
    CodeTabs: ({ children }: { children: ReactNode }) => {
      const tabs = Array.isArray(children) ? children : [children];
      const items = tabs
        .filter(isValidElement)
        .map((el, i) => ({ id: `t${i}`, props: (el as ReactElement<{ label: string; children?: ReactNode }>).props }));
      return (
        <TabsRoot className="bl-codetabs" variant="underline" defaultValue={items[0]?.id}>
          <TabsList aria-label={t.code}>
            {items.map((it) => (
              <TabsTrigger key={it.id} value={it.id}>
                {it.props.label}
              </TabsTrigger>
            ))}
          </TabsList>
          {items.map((it) => (
            <TabsContent key={it.id} value={it.id}>
              {it.props.children}
            </TabsContent>
          ))}
        </TabsRoot>
      );
    },
    Tab: ({ children }: { children: ReactNode }) => <>{children}</>,
    table: ({ children }: ComponentProps<"table">) => (
      <ProseTable label={columnsOf(children) || t.table}>{children}</ProseTable>
    ),
    Note: ({ children }: { children: ReactNode }) => <div className="bl-note">{children}</div>,
    Figure: (props: { id: string; alt: string; caption?: React.ReactNode }) => <Figure {...props} locale={locale} />,
    Clip: (props: { id: string; alt: string; caption?: React.ReactNode }) => <Clip {...props} locale={locale} />,
    Utilization: (props: { hourly?: number | string; seconds?: number | string; hosted?: number | string }) => (
      <Utilization {...props} locale={locale} />
    ),
    /* The issue curve of chapter 10 (lib/issue-curve.json), with its text version: a table of the days named in `dates`. */
    IssueCurve: (props: { dates?: string }) => <IssueCurve {...props} locale={locale} />,
    /* Each product's accent, dark and light, read from @krizaka/tokens with its WCAG ratios (lib/palette.ts):
       <Palette label dark light fill text fillRatio textRatio/>, the words in the post's language. */
    Palette: ({ label, ...words }: { label: string } & PaletteWords) => (
      <Palette label={label} locale={locale} words={words} />
    ),
    /* The steps of a process: <Pipeline label><Stage title note?>…</Stage></Pipeline>. */
    Pipeline: ({ label, children }: { label: string; children: ReactNode }) => (
      <Pipeline
        label={label}
        stages={childProps<{ title: string; note?: string; children?: ReactNode }>(children).map((stage) => ({
          title: stage.title,
          note: stage.note,
          text: textOf(stage.children).trim(),
        }))}
      />
    ),
    Stage: () => null,
    /* What waits on each line of work, then the beats in order (lib/rails.ts):
       <Rails label><Rail name state? station? wagons="PR 1:go | PR 2:wait"/><Beat>…</Beat></Rails>. */
    Rails: ({ label, children }: { label: string; children: ReactNode }) => {
      const parts = Array.isArray(children) ? children : [children];
      const rails = parts
        .filter(
          (el): el is ReactElement<RailProps> => isValidElement(el) && (el.props as RailProps).wagons !== undefined,
        )
        .map((el) => el.props);
      const beats = parts
        .filter(
          (el): el is ReactElement<{ children?: ReactNode }> =>
            isValidElement(el) && (el.props as RailProps).wagons === undefined,
        )
        .map((el) => textOf(el.props.children).trim())
        .filter(Boolean);
      return <Rails label={label} rails={rails} beats={beats} locale={locale} />;
    },
    Rail: () => null,
    Beat: () => null,
    /* <Split label><Side title items/></Split>, <Layers label><Layer tag title note items level/></Layers>: lists in a frame
       (lib/figures.ts parses their string props), and <Bars label source format stacked series data/>, a chart. */
    Split: ({ label, children }: { label: string; children: ReactNode }) => (
      <Split label={label} sides={childProps<{ title: string; items?: string }>(children)} />
    ),
    Side: () => null,
    /* <Plate label>…</Plate>: a framed figure around blocks that are not a figure themselves (CodeTabs of real excerpts). */
    Plate: ({ label, children }: { label: string; children: ReactNode }) => (
      <figure className="bl-plate" data-reveal="soft">
        <div className="bl-plate-paper">{children}</div>
        <figcaption>{label}</figcaption>
      </figure>
    ),
    Layers: ({ label, children }: { label: string; children: ReactNode }) => (
      <Layers
        label={label}
        layers={childProps<{ tag?: string; title: string; note?: string; items?: string; level?: string }>(children)}
      />
    ),
    Layer: () => null,
    Bars: (props: {
      label: string;
      source?: string;
      format?: string;
      stacked?: string;
      series: string;
      data: string;
    }) => <Bars {...props} locale={locale} />,
    Row: ({ children }: { children: React.ReactNode }) => <div className="bl-row">{children}</div>,
    /* <Sketch id title><Callout n label>what it is for</Callout></Sketch>: a screen drawn as with a pen in a notebook by
       @krizaka/ui/sketch, its spec in content/sketches/<id>.ts (lib/sketches.ts), its legend the chapter's words, one line
       per circled number. A before / after pair is a SketchPair, each side with its own lines. A bad id, a number without
       its line or a line without its number fails the build. The SVG is named by aria-label only (no <title>). */
    Sketch: ({ id, title, children }: { id: string; title: string; children?: ReactNode }) => {
      const entry = sketchOf(id);
      const legend: SketchLegendItem[] = childProps<{ n: string; label: string; children?: ReactNode }>(children).map(
        (c) => ({
          n: Number(c.n),
          label: `${c.label}${d.sketch.separator.trimEnd()}`,
          text: textOf(c.children).trim(),
        }),
      );
      const problems = [
        ...drawingProblems(id, entry),
        ...legendProblems(
          id,
          entry,
          legend.map((l) => l.n),
        ),
      ];
      if (problems.length > 0) throw new Error(problems.join("\n"));
      if ("spec" in entry)
        return (
          <Sketch
            className="bl-sketch"
            data-sketch={id}
            title={title}
            spec={entry.spec}
            legend={legend}
            caption={title}
          />
        );
      return (
        <figure className="bl-sketch" data-sketch={id}>
          <SketchPair
            beforeLabel={d.sketch.before}
            afterLabel={d.sketch.after}
            before={{
              title: `${d.sketch.before}${d.sketch.separator}${title}`,
              spec: entry.before,
              legend: legendFor(entry.before, legend),
            }}
            after={{
              title: `${d.sketch.after}${d.sketch.separator}${title}`,
              spec: entry.after,
              legend: legendFor(entry.after, legend),
            }}
          />
          <figcaption className="kz-sketch-caption">{title}</figcaption>
        </figure>
      );
    },
    Callout: () => null,
    /* A model named in a post, linked to its official page (lib/models.ts) — the first mention; the lint checks it. */
    Model: ({ id, children }: { id: string; children: ReactNode }) => (
      <a className="bl-model" href={modelUrl(id)} rel="external noopener">
        {children}
      </a>
    ),
  };
}
