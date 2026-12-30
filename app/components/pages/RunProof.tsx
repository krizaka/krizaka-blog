import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { CodeBlock } from "@krizaka/ui/code-block";
import { format, getDictionary, type Locale } from "@/lib/i18n";
import {
  consoleSteps,
  kindCounts,
  logText,
  parseRunCases,
  parseRunLog,
  RUN_KINDS,
  type RunCase,
  type RunKind,
} from "@/lib/run-log";
import { FigureFrame } from "./FigureFrame";
import { ProseTable } from "./ProseTable";

/* A real run, shown from its proof (krizaka-internal#4433). `<RunConsole proof="…-log"/>` is the run's log, as text, with what it holds
   counted from the log. `<RunCases proof="…-cases"/>` gives each PR's figures, or « in progress » while the run's proof is not synced. The
   files are content/proofs/*, copied byte for byte by scripts/proofs.mjs (sources.json); nothing here is typed. */

type SegmentKey = "start" | "overlap" | "stack" | "land" | "conflict";
export type RunProofLabels = {
  stamp: string;
  title: string;
  note: string;
  legend: string;
  segments: Record<SegmentKey, string>;
  kinds: Record<RunKind, string>;
  cases: {
    caption: string;
    pending: string;
    columns: Record<"pr" | "team" | "conflicts" | "rework" | "minutes" | "verdict", string>;
    teams: Record<string, string>;
    verdicts: Record<RunCase["verdict"], string>;
    stackedOn: string;
  };
};

/** The parts of a run, by the time they begin (UTC): each log's own, the words are the messages'. */
const PARTS: Record<string, readonly { from: string; key: SegmentKey }[]> = {
  "overlap-live-2026-11-19-log": [
    { from: "16:18", key: "start" },
    { from: "16:44", key: "overlap" },
    { from: "16:54", key: "stack" },
    { from: "17:31", key: "land" },
    { from: "17:54", key: "conflict" },
  ],
};

type Source = { id: string; file: string; repo: string; commit: string | null };
const PROOFS = join(process.cwd(), "content", "proofs");
const sources = (): Source[] =>
  (JSON.parse(readFileSync(join(PROOFS, "sources.json"), "utf8")) as { proofs: Source[] }).proofs;

/** The copy of a proof, or undefined while its run is not over (no commit, no file). */
function proofText(id: string): string | undefined {
  const s = sources().find((p) => p.id === id);
  if (!s) throw new Error(`RunProof: no proof ${id} in content/proofs/sources.json`);
  const file = join(PROOFS, s.file);
  return s.commit && existsSync(file) ? readFileSync(file, "utf8") : undefined;
}

export function RunConsole({ proof, locale }: Readonly<{ proof: string; locale: Locale }>) {
  const { post, runProof } = getDictionary(locale);
  const labels: RunProofLabels = runProof;
  const text = proofText(proof);
  const parts = PARTS[proof];
  if (!text || !parts) throw new Error(`RunConsole: ${proof} is not a synced log with its parts`);
  const events = parseRunLog(text);
  const counts = kindCounts(events);
  const kinds = RUN_KINDS.filter((kind) => counts[kind] > 0).map((kind) => `${labels.kinds[kind]} ${counts[kind]}`);
  return (
    <FigureFrame
      bare
      caption={
        <>
          <span className="block">{labels.stamp}</span>
          <span className="mt-2 block">{format(labels.legend, { kinds: kinds.join(" · ") })}</span>
          <span className="mt-2 block">{labels.note}</span>
        </>
      }
    >
      <CodeBlock
        className="bl-code"
        code={logText(
          consoleSteps(
            events,
            parts.map((part) => ({ from: part.from, command: labels.segments[part.key] })),
          ),
        )}
        file={labels.title}
        copyLabel={post.copy}
        copiedLabel={post.copiedCode}
      />
    </FigureFrame>
  );
}

const COLUMNS = ["pr", "team", "conflicts", "rework", "minutes", "verdict"] as const;

export function RunCases({ proof, locale }: Readonly<{ proof: string; locale: Locale }>) {
  const text = proofText(proof);
  const labels: RunProofLabels["cases"] = getDictionary(locale).runProof.cases;
  if (!text) return <p>{labels.pending}</p>;
  return (
    <FigureFrame caption={labels.caption} bare>
      <ProseTable label={getDictionary(locale).post.table}>
        <thead>
          <tr>
            {COLUMNS.map((column) => (
              <th key={column} scope="col">
                {labels.columns[column]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {parseRunCases(text).map((run) => (
            <tr key={run.pr}>
              <th scope="row">
                #{run.pr}
                {run.stacked_on && (
                  <span className="block font-normal">{format(labels.stackedOn, { pr: `#${run.stacked_on}` })}</span>
                )}
              </th>
              <td>{labels.teams[run.team] ?? run.team}</td>
              <td>{run.conflicts}</td>
              <td>{run.rework_pushes}</td>
              <td>{run.minutes}</td>
              <td>{labels.verdicts[run.verdict]}</td>
            </tr>
          ))}
        </tbody>
      </ProseTable>
    </FigureFrame>
  );
}
