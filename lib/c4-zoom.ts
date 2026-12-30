/* Pure data model for the C4Zoom interactive figure: a fictional system drawn at four C4 levels (Context, Containers,
   Components, Code). The user clicks to zoom in C1 → C4; the state is a path of selected parent node ids. The system
   is entirely FICTIONAL (a local florist booking tool, "Floricel") — it does not describe Krizaka. Pure data and state,
   no React, no I/O — tested in tests/c4-zoom.test.mjs. */

export const LEVELS = ["c1", "c2", "c3", "c4"] as const;
export type Level = (typeof LEVELS)[number];

/** Every part of the fictional system; its name and what it is made with are words (messages c4Zoom.nodes). */
export const NODE_IDS = [
  "floricel",
  "client",
  "catalogue",
  "web",
  "api",
  "worker",
  "db",
  "cache",
  "auth",
  "catalogue-svc",
  "bookings",
  "notifications",
  "ctrl",
  "svc",
  "repo",
  "pricing",
] as const;
export type NodeId = (typeof NODE_IDS)[number];

export type C4Node = {
  id: NodeId;
  /** True when this node has children to zoom into. */
  zoomable: boolean;
};

/** The state of the zoom: which level we are on and the ids of the selected parent nodes at each prior level. */
export type ZoomState = { level: Level; path: readonly NodeId[] };

export const INITIAL_STATE: ZoomState = { level: "c1", path: [] };

/** The parts one level down inside a part; none when it does not open. */
export const childrenOf = (id: NodeId): readonly C4Node[] => INSIDE[id] ?? [];

/** The nodes visible at the current state. */
export function nodesAt({ path }: ZoomState): readonly C4Node[] {
  const parent = path.at(-1);
  return parent ? childrenOf(parent) : ROOTS;
}

/** Zoom into a node (move to the next level, adding nodeId to the path). */
export function zoomIn(state: ZoomState, nodeId: NodeId): ZoomState {
  const idx = LEVELS.indexOf(state.level);
  if (idx >= LEVELS.length - 1) return state;
  return { level: LEVELS[idx + 1], path: [...state.path, nodeId] };
}

/** Go back one level. */
export function zoomOut(state: ZoomState): ZoomState {
  const idx = LEVELS.indexOf(state.level);
  if (idx <= 0) return state;
  return { level: LEVELS[idx - 1], path: state.path.slice(0, -1) };
}

// ── Fictional data: Floricel, a local florist booking tool ───────────────────

export const ROOTS: readonly C4Node[] = [
  { id: "floricel", zoomable: true },
  { id: "client", zoomable: false },
  { id: "catalogue", zoomable: false },
];

const INSIDE: Partial<Record<NodeId, readonly C4Node[]>> = {
  floricel: [
    { id: "web", zoomable: false },
    { id: "api", zoomable: true },
    { id: "worker", zoomable: false },
    { id: "db", zoomable: false },
    { id: "cache", zoomable: false },
  ],
  api: [
    { id: "auth", zoomable: false },
    { id: "catalogue-svc", zoomable: false },
    { id: "bookings", zoomable: true },
    { id: "notifications", zoomable: false },
  ],
  bookings: [
    { id: "ctrl", zoomable: false },
    { id: "svc", zoomable: false },
    { id: "repo", zoomable: false },
    { id: "pricing", zoomable: false },
  ],
};

/** Problems in the C4 data: every part is drawn once, and only a part that holds others opens. Empty when the data is sound. */
export function c4Problems(): string[] {
  const drawn = [...ROOTS, ...Object.values(INSIDE).flat()];
  return NODE_IDS.flatMap((id) => {
    const found = drawn.filter((node) => node.id === id);
    if (found.length !== 1) return [`"${id}" is drawn ${found.length} times`];
    const holds = childrenOf(id).length > 0;
    return found[0].zoomable === holds ? [] : [`"${id}" opens: ${found[0].zoomable}, holds parts: ${holds}`];
  });
}
