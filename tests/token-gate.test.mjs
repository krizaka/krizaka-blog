// The anti-robot token of a form (krizaka-internal#8658): the reader may send before Cloudflare has answered.
import assert from "node:assert/strict";
import { test } from "node:test";
import { TokenGate } from "../lib/token-gate.ts";

test("a token that is there is taken at once, and only once", async () => {
  const gate = new TokenGate();
  gate.offer("a");
  assert.equal(await gate.take(), "a");
  await assert.rejects(gate.take(5), /captcha/, "the next request needs its own token");
});

test("a form sent first waits for its token", async () => {
  const gate = new TokenGate();
  const sent = gate.take();
  gate.offer(null); // the theme changed: the box is drawn again
  gate.offer("b");
  assert.equal(await sent, "b");
});

test("a check that fails tells the form that waits, and the next one at once", async () => {
  const gate = new TokenGate();
  const sent = gate.take();
  gate.fail();
  await assert.rejects(sent, /captcha/);
  await assert.rejects(gate.take(), /captcha/);
  gate.offer("c");
  assert.equal(await gate.take(), "c", "a new token opens the gate again");
});

test("a token that expired is not sent", async () => {
  const gate = new TokenGate();
  gate.offer("old");
  gate.offer(null);
  await assert.rejects(gate.take(5), /captcha/);
});
