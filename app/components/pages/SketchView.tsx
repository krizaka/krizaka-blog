import * as glyphs from "@krizaka/icons/glyphs";
import type { Glyph } from "@krizaka/icons/glyphs";
import type { ReactNode } from "react";
import {
  legendFor,
  type Pt,
  type SketchEntry,
  type SketchLegendItem,
  type SketchShape,
  type SketchSpec,
} from "@/lib/sketches";
import { FigureFrame } from "./FigureFrame";

/* The drawing of a screen (content/sketches/): straight strokes in the page's tokens, a number on each part, and the legend that says
   what each number is for. Drawn on the server, no script. */

/** The room around the screen for its outline and the numbers that stand on its edge. */
const MARGIN = 18;
const LINE_GAP = 12;
const HATCH_GAP = 9;
const ARROW_WING = 9;
const GLYPH_SIZE = 24;

const FILLS = { none: "fill-none", soft: "fill-surface-3", accent: "fill-accent-soft" };
const INK = "stroke-fg-secondary";

/** The two strokes of an arrow's head at `to`. */
function headOf([fx, fy]: Pt, [tx, ty]: Pt): string {
  const angle = Math.atan2(ty - fy, tx - fx) + Math.PI;
  const [a, b] = [angle - 0.45, angle + 0.45].map(
    (side) => `${(tx + Math.cos(side) * ARROW_WING).toFixed(1)} ${(ty + Math.sin(side) * ARROW_WING).toFixed(1)}`,
  );
  return `M${a}L${tx} ${ty}L${b}`;
}

/** Straight diagonals across an area that is masked on purpose. */
function hatchOf({ x, y, w, h }: Readonly<{ x: number; y: number; w: number; h: number }>): string {
  let path = "";
  for (let sum = x + y + HATCH_GAP; sum < x + w + y + h; sum += HATCH_GAP) {
    const from = Math.max(x, sum - y - h);
    const to = Math.min(x + w, sum - y);
    path += `M${from} ${sum - from}L${to} ${sum - to}`;
  }
  return path;
}

function glyphOf(name: string): Glyph {
  if (!Object.hasOwn(glyphs.glyphIndex, name)) throw new Error(`Sketch: « ${name} » is not an @krizaka/icons glyph`);
  return (glyphs as unknown as Record<string, Glyph>)[name];
}

function Icon({ shape }: Readonly<{ shape: Extract<SketchShape, { kind: "icon" }> }>) {
  const glyph = glyphOf(shape.name);
  return (
    <g className={INK} transform={`translate(${shape.x} ${shape.y}) scale(${(shape.size ?? GLYPH_SIZE) / GLYPH_SIZE})`}>
      {glyph.p?.map((d) => (
        <path key={d} d={d} />
      ))}
      {glyph.c?.map(([cx, cy, r]) => (
        <circle key={`${cx} ${cy} ${r}`} cx={cx} cy={cy} r={r} />
      ))}
      {glyph.n?.map(([cx, cy]) => (
        <circle key={`${cx} ${cy}`} className="fill-fg-secondary" cx={cx} cy={cy} r={glyphs.NODE_RADIUS} />
      ))}
    </g>
  );
}

function Shape({ shape }: Readonly<{ shape: SketchShape }>): ReactNode {
  switch (shape.kind) {
    case "box":
      return (
        <rect
          className={`${INK} ${FILLS[shape.fill ?? "none"]}`}
          strokeDasharray={shape.dashed ? "5 4" : undefined}
          x={shape.x}
          y={shape.y}
          width={shape.w}
          height={shape.h}
          rx={3}
        />
      );
    case "button":
      return (
        <rect
          className={shape.variant === "primary" ? "fill-accent stroke-accent" : `${INK} fill-surface-1`}
          x={shape.x}
          y={shape.y}
          width={shape.w}
          height={shape.h}
          rx={4}
        />
      );
    case "lines":
      return Array.from({ length: shape.count }, (_, i) => {
        const y = shape.y + i * LINE_GAP;
        const short = shape.count > 1 && i === shape.count - 1;
        return (
          <path
            key={y}
            className="stroke-border-strong"
            strokeWidth={3}
            d={`M${shape.x} ${y}H${shape.x + shape.w * (short ? 0.6 : 1)}`}
          />
        );
      });
    case "line":
      return <path className={INK} d={`M${shape.from.join(" ")}L${shape.to.join(" ")}`} />;
    case "arrow":
      return (
        <path className={INK} d={`M${shape.from.join(" ")}L${shape.to.join(" ")}${headOf(shape.from, shape.to)}`} />
      );
    case "icon":
      return <Icon shape={shape} />;
    case "hatch":
      return (
        <g className={INK}>
          <rect x={shape.x} y={shape.y} width={shape.w} height={shape.h} rx={3} />
          <path className="stroke-border-strong" d={hatchOf(shape)} />
        </g>
      );
  }
}

function Outline({ spec }: Readonly<{ spec: SketchSpec }>) {
  const frame = spec.frame ?? "desktop";
  if (frame === "none") return null;
  const pad = frame === "phone" ? 12 : 6;
  return (
    <rect
      className={`${INK} fill-surface-1`}
      x={-pad}
      y={-pad}
      width={spec.width + 2 * pad}
      height={spec.height + 2 * pad}
      rx={frame === "phone" ? 18 : 6}
    />
  );
}

/** One screen. The numbers are text over the drawing: they keep their size when it shrinks to a phone's width. */
export function SketchView({ spec, title }: Readonly<{ spec: SketchSpec; title: string }>) {
  const width = spec.width + 2 * MARGIN;
  const height = spec.height + 2 * MARGIN;
  const share = (value: number, whole: number) => `${(((value + MARGIN) / whole) * 100).toFixed(2)}%`;
  const callouts = spec.callouts ?? [];
  return (
    <div className="relative mx-auto" style={{ maxWidth: width }}>
      <svg
        className="block h-auto w-full"
        viewBox={`${-MARGIN} ${-MARGIN} ${width} ${height}`}
        role="img"
        aria-label={title}
        fill="none"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <Outline spec={spec} />
        {spec.shapes.map((shape, i) => (
          <Shape key={`${shape.kind}-${i}`} shape={shape} />
        ))}
        {callouts.map(
          ({ n, from, at }) =>
            from && <path key={n} className="stroke-accent" d={`M${from.join(" ")}L${at.join(" ")}`} />,
        )}
      </svg>
      {callouts.map(({ n, from, at }) => {
        const [x, y] = from ?? at;
        return (
          <span
            key={n}
            aria-hidden="true"
            className="absolute flex size-6 -translate-1/2 items-center justify-center rounded-full bg-accent text-caption font-semibold text-on-accent"
            style={{ left: share(x, width), top: share(y, height) }}
          >
            {n}
          </span>
        );
      })}
    </div>
  );
}

function Legend({ items }: Readonly<{ items: readonly SketchLegendItem[] }>) {
  return (
    <ol>
      {items.map((item) => (
        <li key={item.n} value={item.n}>
          <strong>{item.label}</strong> {item.text}
        </li>
      ))}
    </ol>
  );
}

/** A drawing of a chapter, or the two of a before and after, each with the lines of its own numbers. */
export function SketchFigure({
  title,
  entry,
  legend,
  words,
}: Readonly<{
  title: string;
  entry: SketchEntry;
  legend: readonly SketchLegendItem[];
  words: { before: string; after: string; separator: string };
}>) {
  const sides =
    "spec" in entry
      ? [{ spec: entry.spec, side: undefined }]
      : [
          { spec: entry.before, side: words.before },
          { spec: entry.after, side: words.after },
        ];
  return (
    <FigureFrame caption={title}>
      {sides.map(({ spec, side }) => (
        <div key={side ?? title} className="bl-drawing p-4">
          {side && <p>{side}</p>}
          <SketchView spec={spec} title={side ? `${side}${words.separator}${title}` : title} />
          <Legend items={legendFor(spec, legend)} />
        </div>
      ))}
    </FigureFrame>
  );
}
