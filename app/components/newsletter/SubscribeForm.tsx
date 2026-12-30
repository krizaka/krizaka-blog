"use client";

/* The newsletter form: the address under its visible label, one button, one small line (who sends, how to stop, what we keep).
   The language is the page's. → POST /api/newsletter/subscribe (functions/packages/newsletter): the server checks the CAPTCHA
   (invisible unless Cloudflare needs an action) and e-mails a confirmation link; nothing is stored until it is opened (double
   opt-in). The consent is explicit through the button's words and the notice line (CASL); the full note is one link away
   (Loi 25). */

import { useCallback, useRef, useState } from "react";
import Link from "next/link";
import { Alert } from "@krizaka/ui/alert";
import { Button } from "@krizaka/ui/button";
import { Field, Input } from "@krizaka/ui/field";
import { format } from "@krizaka/i18n";
import { asSentence } from "@/lib/as-sentence";
import { localizedPath, type Locale } from "@/lib/locale";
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
  /** The words of the button: « S'inscrire » on the newsletter page, « M'abonner » where people read. */
  submit: "submit" | "submitShort";
  /** On the newsletter page, which holds the note on what is kept: the link stays in the page. */
  besideNotice?: boolean;
}

export function SubscribeForm({ id, submit, besideNotice = false }: Readonly<SubscribeFormProps>) {
  const { t, locale } = useI18n();
  const n = t.subscribe;
  const [email, setEmail] = useState("");
  const [touched, setTouched] = useState(false);
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);
  const [captcha, setCaptcha] = useState<string | null>(null);
  const [captchaKey, setCaptchaKey] = useState(0);
  const field = useRef<HTMLInputElement>(null);
  const onToken = useCallback((token: string | null) => setCaptcha(token), []);
  const invalid = touched && !EMAIL.test(email.trim());

  /** A CAPTCHA token is good for one request: a refused form gets a new one, so it can be sent again. */
  function refuse(message: string) {
    setStatus("error");
    setError(message);
    setCaptcha(null);
    setCaptchaKey((key) => key + 1);
  }

  async function send(website: FormDataEntryValue | null) {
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
    if (CAPTCHA_SITE_KEY && !captcha) {
      setStatus("error");
      setError(n.errors.captcha);
      return;
    }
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
    <form className="relative max-w-[34rem]" onSubmit={onSubmit} noValidate>
      <Field.Root>
        <Field.Label htmlFor={`${id}-email`}>{n.email}</Field.Label>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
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
            className="min-h-11 min-w-0 flex-1"
          />
          <Button type="submit" variant="primary" className="min-h-11 shrink-0" loading={status === "sending"}>
            {status === "sending" ? n.sending : n[submit]}
          </Button>
        </div>
        {invalid && (
          <Field.Error id={`${id}-error`} role="alert">
            {n.errors.email}
          </Field.Error>
        )}
        <Field.Hint id={`${id}-notice`} className="max-w-[58ch]">
          {n.consent}{" "}
          <Link href={besideNotice ? `#${NOTICE_ID}` : NOTICE_HREF[locale]} className={INLINE_LINK}>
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
      <CaptchaWidget key={captchaKey} onToken={onToken} label={n.captcha} language={locale} />
      {status === "error" && error && (
        <Alert tone="danger" className="mt-4">
          {error}
        </Alert>
      )}
    </form>
  );
}
