import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

/* typescript:S6759 — the props of a React component are Readonly<…>. */
function tsxFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return tsxFiles(p);
    return p.endsWith(".tsx") && e.name !== "route.tsx" ? [p] : [];
  });
}

export function mutableProps(file) {
  const sf = ts.createSourceFile(file, fs.readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const found = [];
  const visit = (n) => {
    if (ts.isFunctionDeclaration(n) && n.name && /^[A-Z]/.test(n.name.text) && n.parameters.length === 1) {
      const t = n.parameters[0].type;
      const readonly = t && ts.isTypeReferenceNode(t) && t.typeName.getText() === "Readonly";
      if (t && !readonly) found.push(`${file}: ${n.name.text}`);
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return found;
}

test("every component under app/ takes Readonly props", () => {
  const bad = tsxFiles("app").flatMap(mutableProps);
  assert.deepEqual(bad, []);
});
