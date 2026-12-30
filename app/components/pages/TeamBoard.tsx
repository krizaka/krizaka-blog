"use client";
import { useState } from "react";
import { Button } from "@krizaka/ui/button";
import type { Row, Team } from "@/lib/team-board";
import { FigureFrame } from "./FigureFrame";
import { ProseTable } from "./ProseTable";

/* The team board of the cockpit, rebuilt here from simulated data (lib/team-board.ts): one row per team session, the lane it
   runs, the ticket it carries, and « not proven » in words where no fact backs the claim yet. A button lands the waiting facts,
   and takes them back; what it did is said. */

type Labels = {
  caption: string;
  columns: Record<"team" | "lane" | "ticket" | "claim", string>;
  teams: Record<Team, { name: string; lane: string }>;
  proven: string;
  unproven: string;
  reveal: string;
  revealed: string;
};

export function TeamBoard({ board, labels, label }: Readonly<{ board: Row[]; labels: Labels; label?: string }>) {
  const [shown, setShown] = useState(false);
  const caption = label ?? labels.caption;
  return (
    <FigureFrame caption={caption}>
      <div className="bl-inset p-4">
        <Button
          variant="primary"
          className="h-auto min-h-11 whitespace-normal"
          aria-pressed={shown}
          onClick={() => setShown(!shown)}
        >
          {labels.reveal}
        </Button>
        <output className="block min-h-6">{shown && labels.revealed}</output>
      </div>
      <ProseTable label={caption} flush stacked>
        <thead>
          <tr>
            {(["team", "lane", "ticket", "claim"] as const).map((column) => (
              <th key={column} scope="col">
                {labels.columns[column]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {board.map((row) => {
            const proven = row.proven || shown;
            return (
              <tr key={row.team}>
                <th scope="row">{labels.teams[row.team].name}</th>
                <td>{labels.teams[row.team].lane}</td>
                <td>{row.ticket}</td>
                <td className={proven ? "text-fg-success" : "text-fg-danger"}>
                  {proven ? labels.proven : labels.unproven}
                </td>
              </tr>
            );
          })}
        </tbody>
      </ProseTable>
    </FigureFrame>
  );
}
