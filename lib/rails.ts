/* What waits on each line of work of a chapter's train figure (app/components/pages/Rails.tsx). MDX props are strings, so a rail is
   written in a small, readable form, its wagons head first:

     <Rail name="Produit A" state="frozen" wagons="fix(main):fix | PR 2:wait | PR 1:done"/>  */

export const WAGON_STATES = ["wait", "go", "done", "red", "fix", "stack", "free", "model"] as const;
export type WagonState = (typeof WAGON_STATES)[number];

export const RAIL_STATES = ["open", "frozen"] as const;
export type RailState = (typeof RAIL_STATES)[number];

export type Wagon = { label: string; state: WagonState };
export type RailSpec = { name: string; state?: string; station?: string; wagons: string };

/** `"PR 1:go | PR 2:wait"` → the wagons, head first. An unknown or missing state fails the build. */
export function wagonsOf(spec: string): Wagon[] {
  const out = spec
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((part) => {
      const at = part.lastIndexOf(":");
      const state = at > 0 ? part.slice(at + 1).trim() : "";
      if (!(WAGON_STATES as readonly string[]).includes(state))
        throw new Error(`a wagon needs « label:state » with a state of ${WAGON_STATES.join(", ")}: ${part}`);
      return { label: part.slice(0, at).trim(), state: state as WagonState };
    });
  if (out.length === 0) throw new Error("a <Rail> needs at least one wagon");
  return out;
}

export function railState(state: string | undefined): RailState {
  if (state === undefined || state === "") return "open";
  if (!(RAIL_STATES as readonly string[]).includes(state))
    throw new Error(`a <Rail> state is open or frozen: ${state}`);
  return state as RailState;
}
