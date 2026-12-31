"use client";

/* The newsletter form: the address under its visible label, one button, one small line (who sends, how to stop, what we keep).
   The language is the page's. → POST /api/newsletter/subscribe (functions/packages/newsletter): the server checks the CAPTCHA
   (invisible unless Cloudflare needs an action) and e-mails a confirmation link; nothing is stored until it is opened (double
   opt-in). The consent is explicit through the button's words and the notice line (CASL); the full note is one link away
   (Loi 25). A form sent before the CAPTCHA has answered waits for it (lib/token-gate.ts).
   Two places, two looks: the head of the newsletter page, a line with no box, and the end of a text, a field and a button. */

import { useCallback, useRef, useState } from "react";
import Link from "next/link";
import { Alert } from "@krizaka/ui/alert";
import { Button } from "@krizaka/ui/button";
import { Field, Input } from "@krizaka/ui/field";
import { format } from "@krizaka/i18n";
import { asSentence } from "@/lib/as-sentence";
import { localizedPath, type Locale } from "@/lib/locale";
import { TokenGate } from "@/lib/token-gate";
import { INLINE_LINK } from "../inline-link";
import { useI18n } from "../I18nProvider";
import { NOTICE_ID } from "./anchors";
import CaptchaWidget, { CAPTCHA_SITE_KEY } from "./CaptchaWidget";

type Status = "idle" | "sending" | "sent" | "error";
export const EMAIL = /^[^\s@<>()",;:]+@(?:[^\s@<>()",;:.]+\.)+[^\s@<>()",;:.]{2,}$/;
const SUBSCRIBE_ERROR_KEYS: Record<string, "email" | "captcha" | "unavailable"> = {
  invalid: "email",
  captcha: "captcha",
  unavailable: "unavailable",
};
export const SUBSCRIBE_URL = "/api/newsletter/subscribe";

/** The address of the note on what is kept, in each language: a closed list, so no value the page is given reaches the link. */
const NOTICE_HREF: Record<Locale, string> = {
  en: `${localizedPath("en", "/newsletter")}#${NOTICE_ID}`,
  fr: `${localizedPath("fr", "/newsletter")}#${NOTICE_ID}`,
};

/** The status line takes the focus when it replaces the form: a screen reader reads it, a keyboard stays in place. */
const takeFocus = (line: HTMLElement | null) => line?.focus();

interface SubscribeFormProps {
  /** Unique in the page: the field, its error and its notice are named after it. */
  id: string;
  /** Where it stands: the head of the newsletter page, which holds the note on what is kept, or the end of a text. */
  place: "page" | "text";
}

/** What changes with the place: the button's words, the link to the note, when the CAPTCHA loads, the look. */
const PLACES = {
  page: {
    submit: "submit",
    captcha: "focused",
    form: "max-w-[30rem]",
    /* Stands for a field with no box and a button of text, which @krizaka/ui does not have: the line under both is the field's border,
       and takes the accent when the field has the focus; the button keeps its own ring. */
    line: "flex items-stretch gap-2 border-b border-border-control transition-[border-color,box-shadow] has-[input:focus]:border-accent has-[input:focus]:shadow-[0_1px_0_var(--kz-accent)] has-[input[aria-invalid=true]]:border-danger",
    input: "rounded-none border-0 bg-transparent px-0 text-base focus-visible:ring-0 focus-visible:outline-none!",
    button: "px-2 text-base font-semibold text-fg-accent hover:bg-transparent hover:text-fg-accent hover:underline",
  },
  text: {
    submit: "submitShort",
    captcha: "seen",
    form: "max-w-[34rem]",
    line: "flex flex-col gap-3 sm:flex-row sm:items-start",
    input: "",
    button: "",
  },
} as const;

export function SubscribeForm({ id, place }: Readonly<SubscribeFormProps>) {
  const { t, locale } = useI18n();
  const n = t.subscribe;
  const look = PLACES[place];
  const [email, setEmail] = useState("");
  const [touched, setTouched] = useState(false);
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);
  const [captchaKey, setCaptchaKey] = useState(0);
  const field = useRef<HTMLInputElement>(null);
  const [gate] = useState(() => new TokenGate());
  const onToken = useCallback((token: string | null) => gate.offer(token), [gate]);
  const onFail = useCallback(() => gate.fail(), [gate]);
  const invalid = touched && !EMAIL.test(email.trim());

  /** A CAPTCHA token is good for one request: a refused form gets a new one, so it can be sent again. */
  function refuse(message: string) {
    setStatus("error");
    setError(message);
    gate.offer(null);
    setCaptchaKey((key) => key + 1);
  }

  async function send(website: FormDataEntryValue | null) {
    const captcha = CAPTCHA_SITE_KEY ? await gate.take().catch(() => null) : null;
    if (CAPTCHA_SITE_KEY && !captcha) {
      refuse(n.errors.captcha);
      return;
    }
    const res = await fetch(SUBSCRIBE_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: email.trim(), locale, captchaToken: captcha, website: website ?? "" }),
    });
    if (res.ok) {
      setStatus("sent");
      return;
    }
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    refuse(n.errors[SUBSCRIBE_ERROR_KEYS[body.error ?? ""] ?? "other"]);
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setTouched(true);
    if (!EMAIL.test(email.trim())) {
      field.current?.focus();
      return;
    }
    if (status === "sending") return;
    setStatus("sending");
    setError(null);
    send(new FormData(e.currentTarget).get("website")).catch(() => refuse(n.errors.other));
  }

  if (status === "sent") {
    return (
      <output
        ref={takeFocus}
        tabIndex={-1}
        className="block max-w-[58ch] rounded-sm text-body-md text-fg focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-ring"
      >
        <strong className="font-semibold">{asSentence(n.sentTitle)}</strong>{" "}
        {format(n.sentBody, { email: email.trim() })}
      </output>
    );
  }

  return (
    <form className={`relative ${look.form}`} onSubmit={onSubmit} noValidate>
      <Field.Root>
        <Field.Label htmlFor={`${id}-email`}>{n.email}</Field.Label>
        <div className={look.line}>
          <Input
            ref={field}
            id={`${id}-email`}
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            required
            value={email}
            invalid={invalid}
            aria-describedby={invalid ? `${id}-error ${id}-notice` : `${id}-notice`}
            onChange={(e) => setEmail(e.target.value)}
            onBlur={() => setTouched((known) => known || email.trim() !== "")}
            className={`min-h-11 min-w-0 flex-1 ${look.input}`}
          />
          <Button
            type="submit"
            variant={place === "page" ? "ghost" : "primary"}
            className={`min-h-11 shrink-0 ${look.button}`}
            loading={status === "sending"}
          >
            {status === "sending" ? n.sending : n[look.submit]}
          </Button>
        </div>
        {invalid && (
          <Field.Error id={`${id}-error`} role="alert">
            {n.errors.email}
          </Field.Error>
        )}
        <Field.Hint id={`${id}-notice`} className="max-w-[58ch]">
          {n.consent}{" "}
          <Link href={place === "page" ? `#${NOTICE_ID}` : NOTICE_HREF[locale]} className={INLINE_LINK}>
            {n.privacy}
          </Link>
        </Field.Hint>
      </Field.Root>
      {/* A field people never see: robots fill it. */}
      <div className="sr-only" aria-hidden="true">
        <label>
          Website
          <input name="website" type="text" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <CaptchaWidget
        key={captchaKey}
        onToken={onToken}
        onFail={onFail}
        when={captchaKey > 0 ? "now" : look.captcha}
        label={n.captcha}
        language={locale}
      />
      {status === "error" && error && (
        <Alert tone="danger" className="mt-4">
          {error}
        </Alert>
      )}
    </form>
  );
}
