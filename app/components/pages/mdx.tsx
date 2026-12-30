import { isValidElement, type ComponentProps, type ReactElement, type ReactNode } from "react";
import { CodeBlock } from "@krizaka/ui/code-block";
import { Stat } from "@krizaka/ui/stat";
import { NumberTicker } from "@krizaka/ui/number-ticker";
import { ComparisonTable } from "@krizaka/ui/comparison-table";
import { TabsContent, TabsList, TabsRoot, TabsTrigger } from "@krizaka/ui/tabs";
import { getDictionary, type Locale } from "@/lib/i18n";
import { modelUrl } from "@/lib/models";
import { Clip } from "./Clip";
import { Figure } from "./Figure";
import { IssueCurve } from "./IssueCurve";
import { Palette, type PaletteWords } from "./Palette";
import { Pipeline } from "./Pipeline";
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

/* What the MDX of a post may use: tables scroll at phone width, code blocks with a copy button, a <Note> callout,
   <Numbers> with <Num value label hint?/> (the key figures of a passage, set apart), and the media of the library —
   <Figure id alt caption?/> (an image, responsive, blur-up), <Model id> (a model's name linked to its official page) and <Clip id alt caption?/> (a light video player). Both
   show how the result was made. <Row> sets figures side by side (stacked on a phone). Nothing else — a post is prose,
   tables, code and its media. Since the page language: <Steps><Step title>…</Step></Steps> (a journey, an ordered list numbered in mono),
   <Compare label topic before after><Case topic before after [beforeDetail afterDetail]/></Compare> (ComparisonTable, a
   « before / after »), <CodeTabs><Tab label>```fence```</Tab></CodeTabs> (Tabs over CodeBlocks). A whole number in <Num> climbs
   with NumberTicker; blocks arrive with the motion system (`data-reveal`, still under reduced motion). */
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
    /* A real run from its proof (content/proofs, scripts/proofs.mjs): <RunConsole proof/> replays its log, <RunCases proof/> gives
       each PR's figures, or « in progress » while the run's proof is not synced. */
    RunConsole: ({ proof }: { proof: string }) => <RunConsole proof={proof} labels={d.runProof} />,
    RunCases: ({ proof }: { proof: string }) => <RunCases proof={proof} labels={d.runProof} />,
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
    Numbers: ({ children }: { children: ReactNode }) => (
      <aside className="bl-numbers" aria-label={t.keyNumbers}>
        {children}
      </aside>
    ),
    Num: ({ value, label, hint }: { value: string; label: string; hint?: string }) => (
      <Stat
        data-reveal="soft"
        className="bl-num"
        label={label}
        value={/^\d{1,9}$/.test(value) ? <NumberTicker value={Number(value)} locale={locale} /> : value}
        hint={hint}
      />
    ),
    /* A journey's steps, numbered in the margin's mono like the home's chapter numbers: no glyph, no icon (founder 2026-10-31). */
    Steps: ({ children }: { children: ReactNode }) => (
      <ol className="bl-steps" data-reveal="soft">
        {childProps<{ title: string; children?: ReactNode }>(children).map((c, i) => (
          <li key={c.title}>
            <span className="bl-steps-n" aria-hidden="true">
              {String(i + 1).padStart(2, "0")}
            </span>
            <span className="bl-steps-body">
              <strong>{c.title}</strong>
              {textOf(c.children).trim() && <span>{textOf(c.children).trim()}</span>}
            </span>
          </li>
        ))}
      </ol>
    ),
    Step: () => null,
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
      <div className="bl-compare">
        <ComparisonTable
          label={label}
          topicLabel={topic}
          columns={[
            { id: "before", label: before },
            { id: "after", label: after },
          ]}
          highlight="after"
          rows={childProps<{
            topic: string;
            before: string;
            after: string;
            beforeDetail?: string;
            afterDetail?: string;
          }>(children).map((c, i) => ({
            id: `case-${i}`,
            topic: c.topic,
            answers: {
              before: { key: c.before, detail: c.beforeDetail },
              after: { key: c.after, detail: c.afterDetail },
            },
          }))}
        />
      </div>
    ),
    Case: () => null,
    CodeTabs: ({ children }: { children: ReactNode }) => {
      const tabs = Array.isArray(children) ? children : [children];
      const items = tabs
        .filter(isValidElement)
        .map((el, i) => ({ id: `t${i}`, props: (el as ReactElement<{ label: string; children?: ReactNode }>).props }));
      return (
        <TabsRoot className="bl-codetabs" variant="segmented" defaultValue={items[0]?.id}>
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
    table: (props: ComponentProps<"table">) => (
      <section
        className="bl-table"
        tabIndex={0}
        aria-label={columnsOf(props.children) || getDictionary(locale).post.table}
      >
        <table {...props} />
      </section>
    ),
    Note: ({ children }: { children: React.ReactNode }) => <aside className="bl-note">{children}</aside>,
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
    /* A pipeline drawn from the tokens (chapter 11), with its text version: <Pipeline label><Stage title note? tone?>…</Stage></Pipeline>. */
    Pipeline: ({ label, children }: { label: string; children: ReactNode }) => (
      <Pipeline
        label={label}
        locale={locale}
        stages={childProps<{ title: string; note?: string; tone?: string; children?: ReactNode }>(children).map(
          (c) => ({ title: c.title, note: c.note, tone: c.tone, text: textOf(c.children).trim() }),
        )}
      />
    ),
    Stage: () => null,
    /* Trains drawn from the tokens (lib/rails.ts), with a legend and their text version, the beats in order:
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
    /* Figures drawn from the tokens (lib/figures.ts parses their string props), each its own text version, framed on a plate
       with its caption: <Split label><Side title tone items/></Split>, <Layers label><Layer tag title note items level/></Layers>,
       <Bars label source format stacked series data/>. */
    Split: ({ label, children }: { label: string; children: ReactNode }) => (
      <Split label={label} sides={childProps<{ title: string; tone?: string; items?: string }>(children)} />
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
