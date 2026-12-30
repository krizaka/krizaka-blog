"use client";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@krizaka/ui/button";
import { format } from "@/lib/locale";
import type { Beat, Check, Frame, Lane, PlacedCar, Reason } from "@/lib/train-sim";
import { FigureFrame } from "./FigureFrame";

/* The chapter's merge train, played from a pure simulation (lib/train-sim.ts): pull requests enter the queue, a check turns
   green or red, a red one is set aside with its reason, the head merges and the line advances. It opens on its last frame and
   nothing moves until the reader asks: play, or one beat at a time. The beat is said as it changes, and the ordered list under
   the drawing is its text version. */

type Labels = {
  caption: string;
  gate: string;
  beats: Record<Beat, string>;
  reasons: Record<Reason, string>;
  controls: Record<"play" | "pause" | "prev" | "next" | "restart" | "progress", string>;
  textTitle: string;
};

const BEAT_MS = 1700;
const VIEW = { w: 680, h: 250 };
const CAR = { w: 74, h: 34, gap: 12 };
const GATE_X = 322;
const TRACK_Y = 104;
const MIDDLE = TRACK_Y + CAR.h / 2;

/** The top-left of a car at (lane, index): the queue runs left of the gate head-first, the merged line climbs to the right,
    the siding sits below the gate. A car not yet entered waits off the left edge. */
function slot(lane: Lane | "staged", index: number): { x: number; y: number } {
  const step = CAR.w + CAR.gap;
  if (lane === "queue") return { x: GATE_X - 26 - CAR.w - index * step, y: TRACK_Y };
  if (lane === "merged") return { x: GATE_X + 44 + index * step, y: TRACK_Y - 60 };
  if (lane === "siding") return { x: GATE_X - 150 + index * step, y: TRACK_Y + 74 };
  return { x: -CAR.w - 24, y: TRACK_Y };
}

const LANE_LOOK: Record<Lane | "staged", string> = {
  staged: "opacity-0 stroke-border-strong",
  queue: "stroke-border-strong",
  merged: "stroke-success",
  siding: "stroke-danger",
};
const CHECK_LOOK: Partial<Record<Check, string>> = {
  running: "fill-accent",
  green: "fill-success",
  red: "fill-danger",
};

const beatText = (l: Labels, f: Frame): string =>
  format(l.beats[f.beat], { pr: f.carLabel ?? "", reason: f.reason ? l.reasons[f.reason] : "" });

function Car({ name, car, labels }: Readonly<{ name: string; car?: PlacedCar; labels: Labels }>) {
  const lane = car?.lane ?? "staged";
  const { x, y } = slot(lane, car?.index ?? 0);
  return (
    <g
      className={`transition-transform duration-700 motion-reduce:transition-none ${LANE_LOOK[lane]}`}
      style={{ transform: `translate(${x}px, ${y}px)` }}
    >
      <rect className="fill-surface-2" width={CAR.w} height={CAR.h} rx={4} />
      <circle
        className={(car && CHECK_LOOK[car.check]) ?? "fill-fg-muted"}
        stroke="none"
        cx={CAR.w - 11}
        cy={11}
        r={5}
      />
      <text className="fill-fg" stroke="none" fontSize={13} x={CAR.w / 2 - 6} y={CAR.h / 2 + 5} textAnchor="middle">
        {name}
      </text>
      {lane === "siding" && car?.reason && (
        <text className="fill-fg-danger" stroke="none" fontSize={12} y={CAR.h + 17}>
          {labels.reasons[car.reason]}
        </text>
      )}
    </g>
  );
}

export function Train({ frames, labels, label }: Readonly<{ frames: Frame[]; labels: Labels; label?: string }>) {
  const last = frames.length - 1;
  const [at, setAt] = useState(last);
  const [playing, setPlaying] = useState(false);
  const running = playing && at < last;

  useEffect(() => {
    if (!running) return;
    const id = setTimeout(() => setAt((n) => Math.min(n + 1, last)), BEAT_MS);
    return () => clearTimeout(id);
  }, [running, at, last]);

  const frame = frames[at];
  // Every car that ever appears, in order of first entry, so each keeps its place in the page across beats.
  const cars = useMemo(() => {
    const seen = new Map<string, string>();
    for (const f of frames) for (const c of f.cars) if (!seen.has(c.id)) seen.set(c.id, c.label);
    return [...seen].map(([id, name]) => ({ id, name }));
  }, [frames]);
  const placed = new Map(frame.cars.map((c) => [c.id, c]));

  const go = (n: number) => {
    setPlaying(false);
    setAt(Math.max(0, Math.min(n, last)));
  };
  const toggle = () => {
    if (at === last) setAt(0);
    setPlaying(!running);
  };
  const caption = label ?? labels.caption;

  return (
    <FigureFrame caption={caption}>
      <div className="overflow-x-auto p-4" tabIndex={0} role="group" aria-label={caption}>
        <svg
          className="mx-auto block h-auto w-full min-w-136"
          viewBox={`0 0 ${VIEW.w} ${VIEW.h}`}
          aria-hidden="true"
          focusable="false"
          fill="none"
          strokeWidth={1.5}
        >
          <path className="stroke-border-strong" d={`M10 ${MIDDLE}H${GATE_X}`} />
          <path className="stroke-success" d={`M${GATE_X} ${MIDDLE}L${VIEW.w - 10} ${MIDDLE - 60}`} />
          <path
            className="stroke-danger"
            strokeDasharray="6 4"
            d={`M${GATE_X} ${MIDDLE}L${GATE_X - 70} ${MIDDLE + 74}H${GATE_X - 150}`}
          />
          <path className="stroke-accent" d={`M${GATE_X} ${TRACK_Y - 66}V${TRACK_Y + CAR.h + 20}`} />
          <text className="fill-fg-accent" stroke="none" fontSize={13} x={GATE_X + 8} y={TRACK_Y - 54}>
            {labels.gate}
          </text>
          {cars.map((car) => (
            <Car key={car.id} name={car.name} car={placed.get(car.id)} labels={labels} />
          ))}
        </svg>
      </div>
      <div className="bl-inset p-4">
        <output className="block min-h-12">
          {format(labels.controls.progress, { k: String(at + 1), n: String(frames.length) })} ·{" "}
          {beatText(labels, frame)}
        </output>
        <div className="flex flex-wrap gap-2">
          <Button className="h-11" variant="primary" onClick={toggle}>
            {running ? labels.controls.pause : labels.controls.play}
          </Button>
          <Button className="h-11" variant="outline" onClick={() => go(at - 1)} aria-disabled={at === 0}>
            {labels.controls.prev}
          </Button>
          <Button className="h-11" variant="outline" onClick={() => go(at + 1)} aria-disabled={at === last}>
            {labels.controls.next}
          </Button>
          <Button className="h-11" variant="outline" onClick={() => go(0)}>
            {labels.controls.restart}
          </Button>
        </div>
        <ol aria-label={labels.textTitle}>
          {frames.slice(1).map((f) => (
            <li key={f.step}>{beatText(labels, f)}</li>
          ))}
        </ol>
      </div>
    </FigureFrame>
  );
}
