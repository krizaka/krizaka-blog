/* The blog's newsletter, as small functions shared by the three actions (subscribe, confirm, unsubscribe) and by the
   new-post sender (scripts/newsletter-send.mjs). Source of the copies generated next to each action (scripts/bundle-functions.mjs).

   Double opt-in, with nothing stored before the confirmation: the form sends a signed, expiring token by e-mail; only
   the click on it writes the address to the list (table newsletter_subscribers, database krizaka_newsletter on the
   Postgres cluster), with the language and the date and source of the consent (CASL: the proof of consent).
   Unsubscribing deletes the row: nothing is kept about someone who left (Loi 25: keep only what is needed). Mailgun only
   sends.

   Environment (bounded contexts, set on the functions component of .do/app.yaml, secrets never in the repository):
   MAIL_API_KEY, MAIL_DOMAIN, MAIL_API_URL (default https://api.mailgun.net), MAIL_FROM, MAIL_TOKEN_SECRET (signs the
   links), MAIL_SEND_TOKEN (the bearer of the send action), MAIL_SENDER_ADDRESS (the postal address in every e-mail),
   DATABASE_URL + DATABASE_CA_CERT (the newsletter role), ABUSE_CAPTCHA_PROVIDER=turnstile + ABUSE_CAPTCHA_SECRET_KEY. */
const crypto = require("node:crypto");

const SITE = "https://blog.krizaka.com";
const LOCALES = ["en", "fr"];
/** How long a confirmation link stays valid. A protocol choice (the link is in an e-mail), not a business rule. */
// @fixed: the lifetime of a link sent by e-mail, part of the double opt-in protocol
const CONFIRM_TTL_MS = 48 * 3600 * 1000;
const EMAIL = /^[^\s@<>()",;:]+@(?:[^\s@<>()",;:.]+\.)+[^\s@<>()",;:.]{2,}$/;

/** A value is configured when it is set and is not the `unset` placeholder of the app spec. */
const configured = (v) => typeof v === "string" && v.trim() !== "" && v !== "unset";
const normalizeEmail = (v) => (typeof v === "string" ? v.trim().toLowerCase() : "");
const validEmail = (v) => v.length <= 254 && EMAIL.test(v);
const pickLocale = (v) => (LOCALES.includes(v) ? v : "en");

const b64 = (s) => Buffer.from(s).toString("base64url");
const mac = (payload, secret) => crypto.createHmac("sha256", secret).update(payload).digest("base64url");

/** A signed token: `c` (confirm, expires) or `u` (the unsubscribe link of every e-mail, never expires — CASL: it must work
    for 60 days at least). */
function makeToken({ email, locale, purpose, now = Date.now() }, secret) {
  const body = { e: email, l: locale, p: purpose };
  if (purpose === "c") body.x = now + CONFIRM_TTL_MS;
  const payload = b64(JSON.stringify(body));
  return `${payload}.${mac(payload, secret)}`;
}

/** The token's content when the signature matches, the purpose is the expected one and it has not expired; else null. */
function readToken(token, purpose, secret, now = Date.now()) {
  if (typeof token !== "string" || token.length > 2048) return null;
  const i = token.lastIndexOf(".");
  if (i < 1) return null;
  const payload = token.slice(0, i);
  const given = Buffer.from(token.slice(i + 1));
  const expected = Buffer.from(mac(payload, secret));
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return null;
  let body;
  try {
    body = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  if (body.p !== purpose || !validEmail(normalizeEmail(body.e))) return null;
  if (purpose === "c" && !(typeof body.x === "number" && now <= body.x)) return null;
  return { email: normalizeEmail(body.e), locale: pickLocale(body.l) };
}

const localePrefix = (locale) => (locale === "fr" ? "/fr" : "");
const pageUrl = (locale, path) => `${SITE}${localePrefix(locale)}${path}`;
/** An action link. `l` (the language) only chooses the page an expired link lands on; the token carries the rest. */
const actionUrl = (action, token, locale) =>
  `${SITE}/api/newsletter/${action}?t=${encodeURIComponent(token)}${locale === "fr" ? "&l=fr" : ""}`;

/* The words of the e-mails. They live here, not in messages/*.json, because the functions are deployed alone. */
/** « on 2026-01-01 » when the consent date is known, nothing otherwise. */
const dateClause = (date, joiner) => (date ? `${joiner}${date}` : "");
const WORDS = {
  en: {
    confirmSubject: "Confirm your subscription to the Krizaka blog",
    confirmBody: (link) =>
      `Hello,\n\nSomeone, probably you, asked to receive the new posts of the Krizaka blog (blog.krizaka.com) at this address.\n\nTo confirm, open this link (valid for 48 hours):\n${link}\n\nIf it wasn't you, ignore this e-mail: nothing was recorded, and you won't hear from us again.\n\nOussama`,
    postSubject: (title) => `New on the Krizaka blog: ${title}`,
    postBody: (title, description, link) => `${title}\n\n${description}\n\nRead it: ${link}\n\nOussama`,
    why: (date) =>
      `You receive this e-mail because you subscribed to the new posts of blog.krizaka.com${dateClause(date, " on ")} and confirmed it.`,
    whyConfirm:
      "You receive this e-mail because this address was entered in the subscription form of blog.krizaka.com.",
    unsubscribe: (link) => `Unsubscribe in one click: ${link}`,
    privacy: `What we keep and why: ${SITE}/newsletter/`,
    sender: (address) =>
      `Sent by Technologies Krizaka Inc. (Krizaka), ${address}. Contact: https://www.krizaka.com/contact`,
  },
  fr: {
    confirmSubject: "Confirmez votre inscription au blogue Krizaka",
    confirmBody: (link) =>
      `Bonjour,\n\nQuelqu'un, sans doute vous, a demandé à recevoir les nouveaux billets du blogue Krizaka (blog.krizaka.com) à cette adresse.\n\nPour confirmer, ouvrez ce lien (valable 48 heures) :\n${link}\n\nSi ce n'était pas vous, ignorez ce courriel : rien n'a été enregistré, et vous n'entendrez plus parler de nous.\n\nOussama`,
    postSubject: (title) => `Nouveau sur le blogue Krizaka : ${title}`,
    postBody: (title, description, link) => `${title}\n\n${description}\n\nLe lire : ${link}\n\nOussama`,
    why: (date) =>
      `Vous recevez ce courriel parce que vous vous êtes inscrit aux nouveaux billets de blog.krizaka.com${dateClause(date, " le ")} et que vous l'avez confirmé.`,
    whyConfirm:
      "Vous recevez ce courriel parce que cette adresse a été saisie dans le formulaire d'inscription de blog.krizaka.com.",
    unsubscribe: (link) => `Se désinscrire en un clic : ${link}`,
    privacy: `Ce que nous gardons et pourquoi : ${SITE}/fr/newsletter/`,
    sender: (address) =>
      `Envoyé par Technologies Krizaka Inc. (Krizaka), ${address}. Contact : https://www.krizaka.com/fr/contact`,
  },
};

const senderAddress = (env) =>
  configured(env.MAIL_SENDER_ADDRESS) ? env.MAIL_SENDER_ADDRESS.trim() : "Montréal (Québec), Canada";

/** The footer every e-mail carries (CASL: who sends, how to reach them, why you get it, how to stop). */
function footer(locale, env, { why, unsubscribeLink }) {
  const w = WORDS[locale];
  return [
    "",
    "—",
    why,
    unsubscribeLink ? w.unsubscribe(unsubscribeLink) : null,
    w.privacy,
    w.sender(senderAddress(env)),
  ]
    .filter((l) => l !== null)
    .join("\n");
}

const escapeHtml = (s) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
/** A plain HTML version of a text e-mail: paragraphs, links clickable. No image, no tracking pixel. */
function toHtml(text) {
  const link = (s) => escapeHtml(s).replace(/(https:\/\/[^\s<]+)/g, '<a href="$1">$1</a>');
  return `<!doctype html><html><body style="font-family:system-ui,-apple-system,Segoe UI,sans-serif;font-size:16px;line-height:1.5;max-width:36rem">${text
    .split("\n\n")
    .map((p) => `<p>${p.split("\n").map(link).join("<br>")}</p>`)
    .join("")}</body></html>`;
}

const CONFIRM_TOKEN = "__CONFIRM_TOKEN__";
/** The confirmation e-mail. `rendered` is the designed one of @krizaka/email for this language (confirmation-emails.json,
    written by scripts/bundle-functions.mjs): the function only fills in the signed link and the postal address. Without it
    (a language the file lacks) the plain text below is the fallback. */
function confirmationEmail({ email, locale }, env, now = Date.now(), rendered = null) {
  const w = WORDS[locale];
  const token = makeToken({ email, locale, purpose: "c", now }, env.MAIL_TOKEN_SECRET);
  const link = actionUrl("confirm", token, locale);
  const mail = rendered?.[locale];
  if (mail) {
    const fill = (text, html) =>
      text
        .split(CONFIRM_TOKEN)
        .join(encodeURIComponent(token))
        .split(SENDER_ADDRESS)
        .join(html ? escapeHtml(senderAddress(env)) : senderAddress(env));
    return { to: email, subject: mail.subject, text: fill(mail.text, false), html: fill(mail.html, true) };
  }
  const text = `${w.confirmBody(link)}\n${footer(locale, env, { why: w.whyConfirm })}`;
  return { to: email, subject: w.confirmSubject, text, html: toHtml(text) };
}

/** What the workflow puts where the reader's own values go in the e-mail it renders once per language
    (scripts/newsletter-email.mjs, @krizaka/email): the unsubscribe token and the postal address. */
const UNSUBSCRIBE_TOKEN = "__UNSUBSCRIBE_TOKEN__";
const SENDER_ADDRESS = "__SENDER_ADDRESS__";
/** The rendered e-mail of a reader: the placeholders replaced (HTML: the address escaped, the token URL-safe by nature). */
const fillRendered = (text, { token, address }, html) =>
  text
    .split(UNSUBSCRIBE_TOKEN)
    .join(encodeURIComponent(token))
    .split(SENDER_ADDRESS)
    .join(html ? escapeHtml(address) : address);

function newPostEmail({ email, locale, consentedAt }, post, env) {
  const w = WORDS[locale];
  const token = makeToken({ email, locale, purpose: "u" }, env.MAIL_TOKEN_SECRET);
  const unsubscribeLink = actionUrl("unsubscribe", token, locale);
  const headers = { "List-Unsubscribe": `<${unsubscribeLink}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" };
  /* The designed e-mail, rendered by the workflow with @krizaka/email: the cover, the button, dark mode, a plain-text part. */
  if (typeof post.html === "string" && typeof post.text === "string") {
    const reader = { token, address: senderAddress(env) };
    return {
      to: email,
      subject: typeof post.subject === "string" && post.subject ? post.subject : w.postSubject(post.title),
      text: fillRendered(post.text, reader, false),
      html: fillRendered(post.html, reader, true),
      headers,
    };
  }
  const text = `${w.postBody(post.title, post.description, post.url)}\n${footer(locale, env, { why: w.why(consentedAt ? String(consentedAt).slice(0, 10) : ""), unsubscribeLink })}`;
  return { to: email, subject: w.postSubject(post.title), text, html: toHtml(text), headers };
}

/* ---- Mailgun (sending only), through fetch (no SDK) ---- */
const api = (env) =>
  (configured(env.MAIL_API_URL) ? env.MAIL_API_URL.trim() : "https://api.mailgun.net").replace(/\/$/, "");
const auth = (env) => `Basic ${Buffer.from("api:" + env.MAIL_API_KEY).toString("base64")}`;
const mailConfigured = (env) =>
  ["MAIL_API_KEY", "MAIL_DOMAIN", "MAIL_FROM", "MAIL_TOKEN_SECRET"].every((k) => configured(env[k]));
const dbConfigured = (env) => configured(env.DATABASE_URL);

async function sendEmail(message, env, fetchImpl = fetch) {
  const form = new URLSearchParams({
    from: env.MAIL_FROM,
    to: message.to,
    subject: message.subject,
    text: message.text,
    html: message.html,
    "o:tracking": "no",
  });
  for (const [k, v] of Object.entries(message.headers ?? {})) form.set(`h:${k}`, v);
  const res = await fetchImpl(`${api(env)}/v3/${env.MAIL_DOMAIN}/messages`, {
    method: "POST",
    headers: { Authorization: auth(env), "Content-Type": "application/x-www-form-urlencoded" },
    body: form.toString(),
  });
  if (!res.ok) throw new Error(`mail ${res.status}`);
}

/* ---- The list: one small table in the Postgres cluster (database krizaka_newsletter, its own role; db/newsletter.sql).
   `sql(text, params)` returns the rows; the actions get it from connect(env), the tests pass a fake. ---- */

/** How long one statement may run before the server cancels it: a replayed link or a flood cannot hold one of the cluster's
    25 connections for long. */
// @fixed: far above any statement of this table (a few milliseconds), far below the platform's own limit
const STATEMENT_TIMEOUT_MS = 10_000;

/** The most addresses the list holds (bounded capacity): a catch-all domain or a flood of confirmed addresses cannot fill the
    database. Large on purpose; an alert warns at 80 % so the ceiling is raised, or looked into, before it refuses. */
// @fixed: far above the readers a blog can have, far below what the shared cluster can hold
const MAX_SUBSCRIBERS = 200_000;
const ALERT_RATIO = 0.8;

/** Raised when the list is at its ceiling: the write is refused, nothing is stored. */
class ListFull extends Error {
  constructor() {
    super("the list is full: the subscriber ceiling is reached");
    this.name = "ListFull";
    this.code = "LIST_FULL";
  }
}

/** A query function that opens a connection, runs one statement and closes it. Never a pool: the cluster has 25
    connections for every service, and a warm function container would keep an idle one (the platform freezes it between
    calls, so no idle timer ever fires). These actions are rare; one short connection per statement is the right size. */
function connect(env) {
  const { Client } = require("pg");
  const ca = configured(env.DATABASE_CA_CERT) ? env.DATABASE_CA_CERT.replaceAll(String.raw`\n`, "\n") : undefined;
  const url = new URL(env.DATABASE_URL);
  url.searchParams.delete("sslmode");
  return async (text, params = []) => {
    const client = new Client({
      connectionString: url.toString(),
      connectionTimeoutMillis: 8_000,
      statement_timeout: STATEMENT_TIMEOUT_MS,
      ssl: ca ? { ca, rejectUnauthorized: true } : { rejectUnauthorized: true },
    });
    await client.connect();
    try {
      return (await client.query(text, params)).rows;
    } finally {
      await client.end().catch(() => {});
    }
  };
}

/** True when the list holds its ceiling: the subscribe action then e-mails nobody. */
async function listFull(sql, max = MAX_SUBSCRIBERS) {
  const [row] = await sql("select count(*)::int as n from newsletter_subscribers");
  return Number(row?.n ?? 0) >= max;
}

/** Adds (or renews) a confirmed subscriber, with the proof of consent (date and source). One statement: a new address is
    inserted only while the list is under its ceiling (a known address is always renewed). Crossing 80 % of the ceiling is
    logged once (the alert); at the ceiling nothing is written and `ListFull` is thrown. */
async function addSubscriber(sql, { email, locale }, now = new Date(), max = MAX_SUBSCRIBERS) {
  const rows = await sql(
    "insert into newsletter_subscribers (email, locale, consented_at, consent_source) select $1, $2, $3::timestamptz, $4 where exists (select 1 from newsletter_subscribers where email = $1) or (select count(*) from newsletter_subscribers) < $5 on conflict (email) do update set locale = excluded.locale, consented_at = excluded.consented_at, consent_source = excluded.consent_source returning (xmax = 0) as inserted, (select count(*)::int from newsletter_subscribers) as before",
    [email, locale, now.toISOString(), "blog.krizaka.com form, double opt-in (confirmation link)", max],
  );
  if (rows.length === 0) throw new ListFull();
  const [{ inserted, before }] = rows;
  if (inserted && Number(before) + 1 === Math.ceil(max * ALERT_RATIO))
    console.error(
      `newsletter: ALERT the list reached ${Math.round(ALERT_RATIO * 100)} % of its ceiling (${Number(before) + 1} of ${max})`,
    );
}

/** Removes a subscriber: nothing is kept about someone who left. Already gone is fine (a link clicked twice). */
async function removeSubscriber(sql, email) {
  await sql("delete from newsletter_subscribers where email = $1", [email]);
}

/** Every confirmed subscriber: [{ email, locale, consentedAt }]. */
async function listSubscribers(sql) {
  const rows = await sql("select email, locale, consented_at from newsletter_subscribers order by consented_at");
  return rows.map((r) => ({
    email: r.email,
    locale: pickLocale(r.locale),
    consentedAt: r.consented_at instanceof Date ? r.consented_at.toISOString() : String(r.consented_at),
  }));
}

/** Claims a post for sending: true the first time only (the primary key is the lock — never sent twice). */
async function claimPost(sql, slug) {
  const rows = await sql(
    "insert into newsletter_posts (slug) values ($1) on conflict (slug) do nothing returning slug",
    [slug],
  );
  return rows.length === 1;
}

/** Gives a claim back: used only when the send reached nobody, so that the next run can try again (never after a delivery). */
async function releasePost(sql, slug) {
  await sql("delete from newsletter_posts where slug = $1 and coalesce(sent, 0) = 0", [slug]);
}

async function recordSent(sql, slug, sent, failed) {
  await sql("update newsletter_posts set sent = $2, failed = $3, finished_at = now() where slug = $1", [
    slug,
    sent,
    failed,
  ]);
}

/** Sends a post to every subscriber, in their language when it exists in it; one failure does not stop the others. */
async function sendPostToAll(sql, versions, env, send = sendEmail) {
  const members = await listSubscribers(sql);
  let sent = 0;
  let failed = 0;
  for (const m of members) {
    const post = versions[m.locale] ?? versions[LOCALES.find((l) => versions[l])];
    try {
      await send(newPostEmail(m, post, env), env);
      sent++;
    } catch {
      failed++;
    }
  }
  return { sent, failed, total: members.length };
}

const sameSecret = (given, expected) => {
  if (typeof given !== "string" || !configured(expected)) return false;
  const a = crypto.createHash("sha256").update(given).digest();
  const b = crypto.createHash("sha256").update(expected).digest();
  return crypto.timingSafeEqual(a, b);
};

/** The CAPTCHA is Cloudflare Turnstile, checked by @krizaka/rate-limit/turnstile (bundled next to the subscribe action:
    scripts/bundle-functions.mjs); only its configuration is read here. */
const captchaConfigured = (env) =>
  env.ABUSE_CAPTCHA_PROVIDER?.trim().toLowerCase() === "turnstile" && configured(env.ABUSE_CAPTCHA_SECRET_KEY);

/** The visitor's address as the platform forwards it (first hop), or "". */
const clientIp = (args) =>
  String(args?.__ow_headers?.["x-forwarded-for"] ?? "")
    .split(",")[0]
    .trim();
const json = (statusCode, body) => ({
  statusCode,
  headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  body: JSON.stringify(body),
});
const redirect = (location) => ({
  statusCode: 303,
  headers: { Location: location, "Cache-Control": "no-store" },
  body: "",
});

module.exports = {
  SITE,
  LOCALES,
  CONFIRM_TTL_MS,
  configured,
  normalizeEmail,
  validEmail,
  pickLocale,
  makeToken,
  readToken,
  pageUrl,
  actionUrl,
  confirmationEmail,
  newPostEmail,
  UNSUBSCRIBE_TOKEN,
  SENDER_ADDRESS,
  CONFIRM_TOKEN,
  footer,
  toHtml,
  sendEmail,
  mailConfigured,
  dbConfigured,
  connect,
  addSubscriber,
  listFull,
  ListFull,
  MAX_SUBSCRIBERS,
  STATEMENT_TIMEOUT_MS,
  removeSubscriber,
  listSubscribers,
  claimPost,
  releasePost,
  recordSent,
  sendPostToAll,
  sameSecret,
  captchaConfigured,
  clientIp,
  json,
  redirect,
  WORDS,
};
