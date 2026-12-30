"use client";
import { useState } from "react";
import { format, type Locale } from "@/lib/locale";
import { useI18n } from "../I18nProvider";
import { FigureFrame } from "./FigureFrame";
import { ProseTable } from "./ProseTable";

/** The shares of the table under the slider, in per cent. */
const SHARES = [10, 25, 50, 75, 100];

/* « When does a rented GPU beat the hosted price? » — one slider, and a table of five shares under it. The cost of a rented clip is hourly price ÷ (clips per
   busy hour × how busy the machine is). The inputs are the post's own figures (passed as props); nothing is measured here. */
export function Utilization({
  hourly = 3.99,
  seconds = 175,
  hosted = 0.6,
  locale,
}: Readonly<{
  hourly?: number | string;
  seconds?: number | string;
  hosted?: number | string;
  locale: Locale;
}>) {
  const t = useI18n().t.calc;
  const numHourly = Number(hourly) || 3.99;
  const numSeconds = Number(seconds) || 175;
  const numHosted = Number(hosted) || 0.6;
  const [busy, setBusy] = useState(50);
  const perHour = 3600 / numSeconds;
  const rentedAt = (share: number) => numHourly / (perHour * (share / 100));
  const rented = rentedAt(busy);
  const breakEven = Math.ceil((numHourly / (perHour * numHosted)) * 100);
  const usd = (n: number) =>
    new Intl.NumberFormat(locale === "en" ? "en-CA" : "fr-CA", { style: "currency", currency: "USD" }).format(n);
  return (
    <FigureFrame caption={format(t.assumption, { hourly: usd(numHourly), seconds: String(numSeconds) })}>
      <div className="bl-inset p-4">
        <p>
          <strong>{t.title}</strong>
        </p>
        <label className="block">
          {t.busy}: <b>{busy}%</b>
          <input
            type="range"
            className="block h-11 w-full accent-accent"
            min={5}
            max={100}
            step={5}
            value={busy}
            onChange={(e) => setBusy(Number(e.target.value))}
          />
        </label>
        <output className="block">
          {t.perClip}: <b>{usd(rented)}</b>. {t.hosted}: <b>{usd(numHosted)}</b>.{" "}
          <span className="block">
            {rented < numHosted ? t.verdictCheaper : t.verdictDearer}{" "}
            {format(t.breakEven, { percent: String(breakEven) })}
          </span>
        </output>
      </div>
      <ProseTable label={t.title} flush>
        <thead>
          <tr>
            <th scope="col">{t.busy}</th>
            <th scope="col" className="bl-amount">
              {t.perClip}
            </th>
            <th scope="col" className="bl-amount">
              {t.hosted}
            </th>
          </tr>
        </thead>
        <tbody>
          {SHARES.map((share) => (
            <tr key={share}>
              <th scope="row">{share}%</th>
              <td className="bl-amount">{usd(rentedAt(share))}</td>
              <td className="bl-amount">{usd(numHosted)}</td>
            </tr>
          ))}
        </tbody>
      </ProseTable>
    </FigureFrame>
  );
}
