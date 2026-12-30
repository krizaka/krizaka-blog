#!/usr/bin/env node
/* The "new post" e-mail. When a post goes from draft to published (or arrives published), each confirmed subscriber gets
   one e-mail, in their language when the post exists in it (else in the language it has).

   This script finds the posts a push published, waits until they are live, then asks the send action
   (POST /api/newsletter/send, Authorization: Bearer MAIL_SEND_TOKEN) to e-mail the list. The action claims the post first
   (table newsletter_posts, primary key = slug): a re-run, a manual run or two pushes in a row never send it twice.

   Usage (.github/workflows/newsletter.yml runs the first form after a push to main):
     node scripts/newsletter-send.mjs --before <sha> --after <sha>      the posts published by these commits
     node scripts/newsletter-send.mjs --slug <slug>                     one post, by hand (still at most once)
     node scripts/newsletter-send.mjs --slug <slug> --test-to <address> [--locale fr|en]
                                                                        ONE test e-mail to that address only: the list is
                                                                        not read and the post is not claimed
     add --dry-run to print what would be sent without calling the action.

   The e-mail itself is designed with @krizaka/email (scripts/newsletter-email.mjs) and rendered here, once per language. */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import matter from "gray-matter";
import { siteUrl } from "../lib/links.ts";
import { formerSlugs } from "../lib/retired-core.mjs";
import { coverOf, withRenderedEmails } from "./newsletter-email.mjs";

const SITE = siteUrl("blog");
const LOCALES = ["en", "fr"];
const pageUrl = (locale, path) => `${SITE}${locale === "fr" ? "/fr" : ""}${path}`;
/* A post lives at /basics/<slug>/, a story chapter (content/chapters) at /story/<slug>/; both are e-mailed once, keyed by slug
   (a test guards that no slug is shared by a post and a chapter). */
const FILE = /^content\/(?:posts|chapters)\/([a-z0-9]+(?:-[a-z0-9]+)*)\.(en|fr)\.mdx$/;
const KINDS = [
  ["posts", "/basics/"],
  ["chapters", "/story/"],
];
const ZERO = /^0+$/;

// An absolute path, not a lookup in PATH: /usr/bin/git is where the CI runner and macOS both keep it.
const GIT = "/usr/bin/git";
const git = (...args) => execFileSync(GIT, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
const show = (rev, path) => {
  if (!rev || ZERO.test(rev)) return null;
  try {
    return git("show", `${rev}:${path}`);
  } catch {
    return null;
  }
};
const REDIRECTS = JSON.parse(readFileSync(new URL("../lib/redirects.json", import.meta.url), "utf8"));
const isPublished = (source) => source !== null && matter(source).data.draft !== true;
/* `newsletter: hold` in the front matter: the post is published without the automatic e-mail; the founder sends it by hand
   (Actions → Newsletter → Run workflow) when he decides to (krizaka-internal#2071). */
const isHeld = (source) => source !== null && matter(source).data.newsletter === "hold";

/** Whether a file was published before, under its name or, for a renamed chapter, under a former one (krizaka-internal#8578). */
const wasPublished = (path, slug, read) =>
  [slug, ...formerSlugs(REDIRECTS, slug)].some((s) => isPublished(read.before(path.replace(slug, s))));

/** The slugs published between two commits: a post or chapter file that is published after and was a draft (or absent) before,
    and is not on hold (`newsletter: hold`). */
export function publishedBetween(changed, read) {
  const slugs = new Set();
  for (const path of changed) {
    const m = path.match(FILE);
    if (!m) continue;
    if (isHeld(read.after(path))) continue;
    if (isPublished(read.after(path)) && !wasPublished(path, m[1], read)) slugs.add(m[1]);
  }
  return [...slugs].sort((a, b) => (a < b ? -1 : 1)); /* a Set: never equal */
}

/** Where a slug lives: the first of KINDS (posts, then chapters) that has its file in this language. */
function sourceOf(slug, locale, read) {
  for (const [dir, base] of KINDS) {
    const source = read(`content/${dir}/${slug}.${locale}.mdx`);
    if (source !== null) return { source, base };
  }
  return { source: null, base: KINDS[0][1] };
}

/** The post's (or chapter's) versions at a commit: { en?, fr? } with title, description, the public URL and the cover. Only published
    versions. `media` is lib/media.json (the cover's e-mail-sized WebP). */
export function versionsOf(slug, read, media = {}, { drafts = false } = {}) {
  const out = {};
  for (const locale of LOCALES) {
    const { source, base } = sourceOf(slug, locale, read);
    if (source === null || (!drafts && !isPublished(source))) continue;
    const { data } = matter(source);
    out[locale] = {
      title: String(data.title),
      description: String(data.description),
      url: pageUrl(locale, `${base}${slug}/`),
    };
    const coverUrl = data.cover ? coverOf(media, data.cover) : undefined;
    if (coverUrl)
      Object.assign(out[locale], { coverUrl, coverAlt: typeof data.coverAlt === "string" ? data.coverAlt : undefined });
  }
  return out;
}

const isCount = (n) => Number.isInteger(n) && n >= 0;

/** The shape of the send action's answer: {already: true}, or {sent, failed, total} as whole numbers; with `test`, {test: true, sent: 1}.
    Anything else (an empty body, a gateway page, a reply without counts) throws: a send we cannot read is a send we cannot vouch for. */
export function parseSendAnswer(body, { test = false } = {}) {
  if (body === null || typeof body !== "object" || Array.isArray(body))
    throw new Error("newsletter: the send action's answer is not an object");
  if (test) {
    if (body.test !== true || body.sent !== 1)
      throw new Error("newsletter: the send action did not confirm the test e-mail");
    return body;
  }
  if (body.already === true) return { already: true };
  if (!isCount(body.sent) || !isCount(body.failed) || !isCount(body.total))
    throw new Error("newsletter: the send action's answer has no counts (sent, failed, total)");
  return { sent: body.sent, failed: body.failed, total: body.total };
}

/** Asks the send action to e-mail the list; it answers {sent, failed, total} or {already: true}. */
export async function requestSend(slug, versions, token, fetchImpl = fetch, extra = {}) {
  const res = await fetchImpl(`${SITE}/api/newsletter/send`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ slug, versions, ...extra }),
  });
  const text = await res.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    body = undefined;
  }
  if (!res.ok)
    throw new Error(
      `newsletter: the send action answered ${res.status} ${body?.error ?? ""} ${body?.code ?? ""}`.trim(),
    );
  if (body === undefined)
    throw new Error(`newsletter: the send action answered ${res.status} with a body that is not JSON`);
  return parseSendAnswer(body, { test: extra.test !== undefined });
}

/** The switch of the automatic and manual sends: off unless MAIL_NEWSLETTER_ENABLED is exactly "true" (fail closed). */
export const newsletterEnabled = (env = process.env) => env.MAIL_NEWSLETTER_ENABLED === "true";

/** A send that did not reach everyone is a failed run (a red check), never a green line: the list is small and every address counts. */
export function assertDelivered(slug, result) {
  const r = parseSendAnswer(result);
  if (r.already) return `newsletter: ${slug} was already sent`;
  if (r.sent + r.failed !== r.total)
    throw new Error(`newsletter: ${slug} counts do not add up (${r.sent} sent + ${r.failed} failed of ${r.total})`);
  if (r.failed > 0 || r.sent === 0)
    throw new Error(
      `newsletter: ${slug} reached ${r.sent} of ${r.total}; ${r.failed} failed (the mail provider rejected it?)`,
    );
  return `newsletter: ${slug} sent to ${r.sent} of ${r.total}`;
}

async function waitLive(url, minutes = 20) {
  for (let i = 0; i < minutes * 2; i++) {
    const res = await fetch(url, { redirect: "follow" }).catch(() => null);
    if (res?.ok) return true;
    await new Promise((r) => setTimeout(r, 30_000));
  }
  return false;
}

function readArg(name, argv = process.argv) {
  const i = argv.indexOf(name);
  return i > 0 ? argv[i + 1] : undefined;
}

export function resolveSlugs(slugArg, before, after, { gitImpl = git, showImpl = show } = {}) {
  if (slugArg) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slugArg)) {
      throw new Error("newsletter: --slug must be a post's slug");
    }
    return [slugArg];
  }
  // No "before" (a new branch, a forced history): nothing can be told apart, so nothing is sent automatically.
  if (!before || ZERO.test(before)) {
    console.log("newsletter: no previous commit to compare with; use --slug to send by hand");
    return null;
  }
  const changed = gitImpl("diff", "--name-only", before, after, "--", "content/posts", "content/chapters").split("\n");
  return publishedBetween(changed.filter(Boolean), {
    before: (p) => showImpl(before, p),
    after: (p) => showImpl(after, p),
  });
}

function readWorkingFile(path) {
  try {
    return readFileSync(path, "utf8");
  } catch {
    return null;
  }
}

export function formatDryRunSummary(rendered) {
  return JSON.stringify(
    Object.fromEntries(
      Object.entries(rendered).map(([l, v]) => [
        l,
        { title: v.title, url: v.url, subject: v.subject, cover: v.coverUrl ?? null, htmlBytes: v.html.length },
      ]),
    ),
  );
}

export async function deliverSlug(
  slug,
  {
    after,
    dry,
    testTo,
    locale,
    media,
    token,
    readFileImpl = readWorkingFile,
    showImpl = show,
    waitLiveImpl = waitLive,
    fetchImpl = fetch,
  },
) {
  /* A test may preview a draft (the working tree); a real send reads the published commit. */
  const read = testTo ? readFileImpl : (p) => showImpl(after, p);
  const versions = versionsOf(slug, read, media, { drafts: Boolean(testTo) });
  if (!Object.keys(versions).length) {
    console.log(`newsletter: ${slug} is not published at ${after}`);
    return;
  }
  const rendered = await withRenderedEmails(versions);
  if (dry) {
    console.log(`newsletter (dry run): would send ${slug}`, formatDryRunSummary(rendered));
    return;
  }
  if (testTo) {
    const r = await requestSend(slug, rendered, token, fetchImpl, { test: testTo, locale });
    console.log(`newsletter: test e-mail of ${slug} (${r.locale}) sent to ${r.to} only`);
    return;
  }
  for (const v of Object.values(versions)) {
    if (!(await waitLiveImpl(v.url))) {
      throw new Error(`newsletter: ${v.url} is not live after 20 minutes; nothing sent`);
    }
  }
  const r = await requestSend(slug, rendered, token, fetchImpl);
  console.log(assertDelivered(slug, r));
}

export async function cli({
  argv = process.argv,
  env = process.env,
  gitImpl = git,
  showImpl = show,
  readFileImpl = readWorkingFile,
  waitLiveImpl = waitLive,
  fetchImpl = fetch,
  media,
} = {}) {
  const dry = argv.includes("--dry-run");
  const testTo = readArg("--test-to", argv);
  if (!dry && !testTo && !newsletterEnabled(env)) {
    console.log(
      "newsletter: sending is switched off (set the repository variable MAIL_NEWSLETTER_ENABLED to true); nothing sent",
    );
    return;
  }
  const before = readArg("--before", argv);
  const after = readArg("--after", argv) ?? "HEAD";
  const slugs = resolveSlugs(readArg("--slug", argv), before, after, { gitImpl, showImpl });
  if (!slugs) {
    return;
  }
  if (!slugs.length) {
    console.log("newsletter: no post published by these commits");
    return;
  }
  const loadedMedia = media ?? JSON.parse(readFileSync("lib/media.json", "utf8"));
  const token = env.MAIL_SEND_TOKEN;
  if (!dry && !token) {
    throw new Error("newsletter: MAIL_SEND_TOKEN is not set");
  }
  const locale = readArg("--locale", argv);
  for (const slug of slugs) {
    await deliverSlug(slug, {
      after,
      dry,
      testTo,
      locale,
      media: loadedMedia,
      token,
      readFileImpl,
      showImpl,
      waitLiveImpl,
      fetchImpl,
    });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  cli().catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
