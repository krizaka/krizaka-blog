/* The anti-robot token of one form. Cloudflare gives it when it likes, and the reader sends when they like: whoever comes first waits
   for the other. A token is good for one request, so taking it empties the gate. */

/** How long a sent form waits for its token before it says that the check did not pass. */
export const TOKEN_WAIT_MS = 30_000;

export class TokenGate {
  private token: string | null = null;
  private failed = false;
  private waiting: { resolve: (token: string) => void; reject: (why: Error) => void } | null = null;

  /** A token arrived, or the last one is no longer good (null). */
  offer(token: string | null): void {
    this.failed = false;
    this.token = token;
    if (token === null || !this.waiting) return;
    this.token = null;
    this.waiting.resolve(token);
    this.waiting = null;
  }

  /** The check cannot give a token: a form that waits is told now, and the next one at once. */
  fail(): void {
    this.failed = true;
    this.token = null;
    this.waiting?.reject(new Error("captcha"));
    this.waiting = null;
  }

  /** The token, now or as soon as it arrives; rejects when the check fails or takes longer than `wait`. */
  take(wait: number = TOKEN_WAIT_MS): Promise<string> {
    const { token } = this;
    this.token = null;
    if (token !== null) return Promise.resolve(token);
    if (this.failed) return Promise.reject(new Error("captcha"));
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => this.fail(), wait);
      const settle =
        <T>(then: (value: T) => void) =>
        (value: T) => {
          clearTimeout(timer);
          then(value);
        };
      this.waiting = { resolve: settle(resolve), reject: settle(reject) };
    });
  }
}
