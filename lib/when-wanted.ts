/* « Only when it is wanted »: runs `go` once, the first time a form is on screen or takes focus; for a form of the first screen, only
   when it takes focus. The newsletter's CAPTCHA uses it, so
   Cloudflare's script and challenge frame are never fetched with the page. */
export type WantedTarget = Pick<Element, "addEventListener" | "removeEventListener" | "matches">;
/** What shows that a form is wanted: it is on screen, or someone is in it. */
export type WantedWhen = "seen" | "focused";

/** Calls `go` once, the first time `form` is on screen (`seen`) or receives focus, or has it already; returns the cleanup. Without IntersectionObserver the focus alone triggers it. */
export function whenWanted(form: WantedTarget, go: () => void, when: WantedWhen = "seen"): () => void {
  let done = false;
  const fire = () => {
    if (done) return;
    done = true;
    cleanup();
    go();
  };
  const io =
    when === "focused" || typeof IntersectionObserver === "undefined"
      ? null
      : new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && fire());
  io?.observe(form as Element);
  form.addEventListener("focusin", fire);
  function cleanup() {
    io?.disconnect();
    form.removeEventListener("focusin", fire);
  }
  // A reader faster than the page's script is in the field already.
  if (form.matches(":focus-within")) fire();
  return cleanup;
}
