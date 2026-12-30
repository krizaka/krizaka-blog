"use client";
import { useState } from "react";
import { Button } from "@krizaka/ui/button";
import { TabsContent, TabsList, TabsRoot, TabsTrigger } from "@krizaka/ui/tabs";
import { type GroupId, GROUPS, MOCK_DATA, type ScreenGroup, type ScreenId } from "@/lib/cockpit-tour";
import { FigureFrame } from "./FigureFrame";
import { ProseTable } from "./ProseTable";

/* The cockpit's screens, by group: choose one to read what it answers and a small simulated snapshot. All data is SIMULATED —
   no real value, no real connection. The text version lists every screen with its line. */

type Labels = {
  caption: string;
  textVersion: string;
  groups: Record<GroupId, string>;
  screens: Record<ScreenId, { name: string; hint: string }>;
  mockLabel: string;
  mockValueLabel: string;
};

function Screens({ group, labels }: Readonly<{ group: ScreenGroup; labels: Labels }>) {
  const [chosen, setChosen] = useState(group.screens[0].id);
  const screen = labels.screens[chosen];
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {group.screens.map(({ id }) => (
          <Button
            key={id}
            className="h-11"
            variant={id === chosen ? "primary" : "outline"}
            aria-pressed={id === chosen}
            onClick={() => setChosen(id)}
          >
            {labels.screens[id].name}
          </Button>
        ))}
      </div>
      <output className="block">
        <strong>{screen.name}</strong> <span className="block">{screen.hint}</span>
      </output>
      <ProseTable label={screen.name}>
        <thead>
          <tr>
            <th scope="col">{labels.mockLabel}</th>
            <th scope="col">{labels.mockValueLabel}</th>
          </tr>
        </thead>
        <tbody>
          {MOCK_DATA[chosen].map((row) => (
            <tr key={row.label}>
              <th scope="row">{row.label}</th>
              <td>{row.value}</td>
            </tr>
          ))}
        </tbody>
      </ProseTable>
    </>
  );
}

export function CockpitTour({ labels, label }: Readonly<{ labels: Labels; label?: string }>) {
  const caption = label ?? labels.caption;
  return (
    <FigureFrame caption={caption}>
      <TabsRoot className="bl-codetabs bl-inset p-4" defaultValue={GROUPS[0].id}>
        <TabsList aria-label={caption}>
          {GROUPS.map(({ id }) => (
            <TabsTrigger key={id} value={id}>
              {labels.groups[id]}
            </TabsTrigger>
          ))}
        </TabsList>
        {GROUPS.map((group) => (
          <TabsContent key={group.id} value={group.id} className="bl-inset">
            <Screens group={group} labels={labels} />
          </TabsContent>
        ))}
        <details>
          <summary>{labels.textVersion}</summary>
          <ul>
            {GROUPS.flatMap((group) =>
              group.screens.map(({ id }) => (
                <li key={id}>
                  <strong>{labels.screens[id].name}</strong> ({labels.groups[group.id]}){" "}
                  <span className="block">{labels.screens[id].hint}</span>
                </li>
              )),
            )}
          </ul>
        </details>
      </TabsRoot>
    </FigureFrame>
  );
}
