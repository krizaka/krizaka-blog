"use client";

import { useSyncExternalStore } from "react";
import { Button } from "@krizaka/ui/button";
import { offlineStore } from "@/lib/offline-store";
import { useI18n } from "./I18nProvider";
import { PostRow, ROWS } from "./PostRow";

export type SavedChapter = { url: string; title: string; number: string; minutes: string };

/** The chapters this browser holds, each a link that opens with no network, and a way to remove it. */
export function SavedList({ chapters }: Readonly<{ chapters: readonly SavedChapter[] }>) {
  const { t } = useI18n();
  const { status, saved } = useSyncExternalStore(
    offlineStore.subscribe,
    offlineStore.getSnapshot,
    offlineStore.getServerSnapshot,
  );
  if (status === "loading") return null;
  const held = chapters.filter((c) => saved.includes(c.url));
  return (
    <section aria-labelledby="bl-saved-title">
      <h2 id="bl-saved-title" className="mt-0 mb-4 font-display text-title-lg font-semibold text-fg">
        {t.offline.savedTitle}
      </h2>
      {held.length === 0 ? (
        <p className="m-0 text-body-md text-fg-secondary">
          {status === "unsupported" ? t.offline.unsupported : t.offline.empty}
        </p>
      ) : (
        <ul className={ROWS}>
          {held.map((c) => (
            <PostRow
              key={c.url}
              linkAs="a"
              href={c.url}
              title={c.title}
              facts={[
                { key: "chapter", fact: c.number },
                { key: "minutes", fact: c.minutes },
              ]}
              action={
                <Button
                  type="button"
                  variant="secondary"
                  className="mt-3"
                  aria-label={`${t.offline.remove} : ${c.title}`}
                  onClick={() => void offlineStore.remove([c.url])}
                >
                  {t.offline.remove}
                </Button>
              }
            />
          ))}
        </ul>
      )}
    </section>
  );
}
