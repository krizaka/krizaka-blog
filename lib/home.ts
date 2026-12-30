/* The home is the story: the latest chapter, large, then the others by month, the latest first. The order and the dates come
   from the front matter of the chapters, nothing is typed or pinned. Pure, tested in tests/home.test.mjs. */
import { publishedTime } from "./reading.ts";

export type StoryChapter = { slug: string; chapter: number; date: string; publishedAt?: string };
/** The chapters of one month (`id`: `2026-12`). */
export type StoryMonth<C extends StoryChapter = StoryChapter> = { id: string; chapters: C[] };

/** The latest first by `publishedAt` (then `date`); of two out at the same minute, the later in the story. */
const latestFirst = <C extends StoryChapter>(chapters: readonly C[]): C[] =>
  [...chapters].sort((a, b) => publishedTime(b) - publishedTime(a) || b.chapter - a.chapter);

/** The chapter that went out last, and every other one under the month of its date. */
export function storyOf<C extends StoryChapter>(chapters: readonly C[]): { latest?: C; months: StoryMonth<C>[] } {
  const [latest, ...earlier] = latestFirst(chapters);
  const months = Map.groupBy(earlier, (chapter) => chapter.date.slice(0, "YYYY-MM".length));
  return { latest, months: [...months].map(([id, ofMonth]) => ({ id, chapters: ofMonth })) };
}

type Dated = { slug: string; publishedAt?: string; date?: string };

/** The posts newest first by `publishedAt` (then `date`); ties by slug. */
export function postsNewestFirst<P extends Dated>(posts: readonly P[]): P[] {
  return [...posts].sort((a, b) => publishedTime(b) - publishedTime(a) || a.slug.localeCompare(b.slug));
}
