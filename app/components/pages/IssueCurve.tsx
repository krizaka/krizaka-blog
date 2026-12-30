import { LineChart } from "@krizaka/charts/line";
import { format, getDictionary, type Locale } from "@/lib/i18n";
import { cumulate, rowsAt, type IssueCurveFile } from "@/lib/issue-curve";
import data from "@/lib/issue-curve.json";
import { FigureFrame } from "./FigureFrame";
import { ProseTable } from "./ProseTable";

/* <IssueCurve dates="2026-10-09,2026-10-17,…"/> in a chapter: the running totals of the krizaka organisation's public issues
   (lib/issue-curve.json, written by scripts/gen-issue-curve.mjs — never typed), drawn with @krizaka/charts' LineChart, then its
   text version: a table of the given days. The extraction's date and time are said under the title, in Montréal time.
   Props are strings (the renderer drops JavaScript expressions in MDX). */
const file = data as IssueCurveFile;

export function IssueCurve({ dates, locale }: Readonly<{ dates?: string; locale: Locale }>) {
  const t = getDictionary(locale).curve;
  const intl = locale === "en" ? "en-CA" : "fr-CA";
  const rows = cumulate(file.daily);
  const at = new Date(file.extractedAt);
  const zone = { timeZone: "America/Toronto" } as const;
  const description = format(t.description, {
    date: new Intl.DateTimeFormat(intl, { ...zone, dateStyle: "long" }).format(at),
    time: new Intl.DateTimeFormat(intl, { ...zone, timeStyle: "short" }).format(at),
  });
  const { line, ...labels } = t.labels;
  const picked = rowsAt(
    rows,
    (dates ?? "")
      .split(",")
      .map((d) => d.trim())
      .filter(Boolean),
  );
  const num = new Intl.NumberFormat(intl);
  const day = new Intl.DateTimeFormat(intl, { timeZone: "UTC", day: "numeric", month: "short" });
  return (
    <>
      <FigureFrame>
        <div className="p-3">
          <LineChart
            title={t.title}
            description={description}
            data={rows}
            x="date"
            xFormat="day"
            xLabel={t.day}
            series={[
              { key: "created", label: t.opened, color: "neutral", dashed: true },
              { key: "open", label: t.open, color: "accent" },
              { key: "completed", label: t.completed, color: "success" },
              { key: "notPlanned", label: t.notPlanned, color: "warning" },
            ]}
            format="integer"
            zero
            endLabels={false}
            locale={intl}
            labels={{ ...labels, kinds: { line } }}
          />
        </div>
      </FigureFrame>
      {picked.length > 0 && (
        <FigureFrame caption={t.tableCaption} bare>
          <ProseTable label={t.tableCaption} stacked>
            <thead>
              <tr>
                <th scope="col">{t.day}</th>
                <th scope="col" className="bl-amount">
                  {t.opened}
                </th>
                <th scope="col" className="bl-amount">
                  {t.open}
                </th>
                <th scope="col" className="bl-amount">
                  {t.completed}
                </th>
                <th scope="col" className="bl-amount">
                  {t.notPlanned}
                </th>
              </tr>
            </thead>
            <tbody>
              {picked.map((r) => (
                <tr key={r.date}>
                  <th scope="row" className="whitespace-nowrap">
                    {day.format(new Date(`${r.date}T12:00:00Z`))}
                  </th>
                  <td className="bl-amount">{num.format(r.created)}</td>
                  <td className="bl-amount">{num.format(r.open)}</td>
                  <td className="bl-amount">{num.format(r.completed)}</td>
                  <td className="bl-amount">{num.format(r.notPlanned)}</td>
                </tr>
              ))}
            </tbody>
          </ProseTable>
        </FigureFrame>
      )}
    </>
  );
}
