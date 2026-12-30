import test from "node:test";
import assert from "node:assert/strict";

import { languageSwitchPath, localizedPath, splitLocale } from "../lib/locale.ts";

// 2026-10-23: switching language on a post sent the reader to the home page. It now keeps the same post when it is translated.
test("the language switch keeps the reader on the same post when it exists in the other language", () => {
  assert.equal(
    languageSwitchPath("fr", "/posts/orazaka-engine-v2", ["orazaka-engine-v2"]),
    "/fr/posts/orazaka-engine-v2/",
  );
  assert.equal(
    languageSwitchPath("en", "/posts/orazaka-engine-v2/", ["orazaka-engine-v2"]),
    "/en/posts/orazaka-engine-v2/",
  );
});

test("a post without a translation lands on the other language's home, never on a 404", () => {
  assert.equal(languageSwitchPath("fr", "/posts/english-only", []), "/fr/");
});

test("every other page keeps its path", () => {
  assert.equal(languageSwitchPath("fr", "/", []), "/fr/");
  assert.equal(languageSwitchPath("en", "/tags/orazaka", []), "/en/tags/orazaka/");
  assert.equal(languageSwitchPath("fr", "/search", []), "/fr/search/");
});

test("each language lives under its prefix", () => {
  assert.equal(localizedPath("en", "/"), "/en/");
  assert.equal(localizedPath("fr", "/"), "/fr/");
  assert.equal(localizedPath("en", "/story/a"), "/en/story/a/");
  assert.equal(localizedPath("fr", "/story/a/"), "/fr/story/a/");
  assert.equal(languageSwitchPath("en", splitLocale("/fr/").path, []), "/en/");
  assert.equal(languageSwitchPath("fr", splitLocale("/en/story/a/").path, []), "/fr/story/a/");
});

test("splitLocale strips the prefix of a language; an old address without one is English", () => {
  assert.deepEqual(splitLocale("/en/story/a/"), { locale: "en", path: "/story/a/" });
  assert.deepEqual(splitLocale("/en"), { locale: "en", path: "/" });
  assert.deepEqual(splitLocale("/entry/"), { locale: "en", path: "/entry/" });
  assert.deepEqual(splitLocale("/fr/story/a/"), { locale: "fr", path: "/story/a/" });
  assert.deepEqual(splitLocale("/fr"), { locale: "fr", path: "/" });
  assert.deepEqual(splitLocale("/story/a/"), { locale: "en", path: "/story/a/" });
});
