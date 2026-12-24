import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import test from "node:test";

// Patched floors of the advisories cleared in krizaka-internal#7949. A ratchet is tested with >=, never ===.
// A major line is listed with its own first patched version (semver ships fixes for 5.x, 6.x and 7.x).
const FLOORS = {
  semver: { 5: "5.7.3", 6: "6.3.2", 7: "7.8.6" }, // GHSA-rfgr-cjwv-66j6 (range-parsing ReDoS)
  domutils: { 3: "4.1.0", 4: "4.1.0" }, // GHSA-42h4-gpjh-8xhf, GHSA-qx47-vpjg-465w, GHSA-pvqx-4ghw-x6gp
};

const parts = (v) => v.split("-")[0].split(".").map(Number);
const atLeast = (version, floor) => {
  const [a, b] = [parts(version), parts(floor)];
  for (let i = 0; i < 3; i += 1) {
    if (a[i] !== b[i]) return a[i] > b[i];
  }
  return true;
};

const lock = JSON.parse(readFileSync(new URL("../package-lock.json", import.meta.url), "utf8"));
const installed = (name) =>
  Object.entries(lock.packages)
    .filter(([path]) => path === `node_modules/${name}` || path.endsWith(`/node_modules/${name}`))
    .map(([path, entry]) => ({ path, version: entry.version }));

for (const [name, byMajor] of Object.entries(FLOORS)) {
  test(`${name}: every installed copy is at or above its patched floor`, () => {
    const copies = installed(name);
    assert.ok(copies.length > 0, `${name} is in the lockfile`);
    for (const { path, version } of copies) {
      const major = Number(version.split(".")[0]);
      const floor = byMajor[major] ?? Object.values(byMajor)[0];
      const patched = major < Math.min(...Object.keys(byMajor).map(Number)) ? false : atLeast(version, floor);
      assert.ok(patched, `${path} is ${version}, patched floor ${floor}`);
    }
  });
}
