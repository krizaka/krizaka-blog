import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { test } from "node:test";

// 2026-12-30: the founder deleted this repository; its address answers 404 (krizaka-internal#8644). Its name is built here, so that
// this file does not name it either. The changelog keeps its history.
const GONE = ["krizaka", "coming", "soon"].join("-");

test("no file but the changelog names the deleted repository", () => {
  const files = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" }).split("\0").filter(Boolean);
  assert.ok(files.length > 100, "the files of the repository are listed");
  let named = "";
  try {
    named = execFileSync("git", ["grep", "-lIF", GONE, "--", ".", ":!CHANGELOG.md"], { encoding: "utf8" });
  } catch (error) {
    if (error.status !== 1) throw error; // 1: git grep found nothing
  }
  assert.equal(named, "");
});
