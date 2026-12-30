#!/usr/bin/env node
/* Renders the mark of the Open Graph images (lib/og.tsx) only: @krizaka/ui's ProductLogo, still, on the light theme. The tab,
   apple-touch and manifest icons are not drawn here: scripts/sync-brand-icons.mjs copies them from the brand CDN.
   Written to the git-ignored .cache/og-mark.svg. */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ProductLogo } from "@krizaka/ui";

/* Each shape carries its light colour as an attribute and both themes in `style` (light-dark()), which the image renderer does
   not read: the styles leave, the attributes stay. */
const mark = renderToStaticMarkup(createElement(ProductLogo, { id: "krizaka", size: 96, animated: false })).replace(
  / style="[^"]*"/g,
  "",
);
const markOut = join(dirname(fileURLToPath(import.meta.url)), "..", ".cache", "og-mark.svg");
mkdirSync(dirname(markOut), { recursive: true });
writeFileSync(markOut, mark);
console.log(`og mark: ${mark.length} bytes`);
