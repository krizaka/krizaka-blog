/* Puts chapters in a browser the way a reader kept them before the save button left (krizaka-internal#8121): the checks of reading
   offline need a browser that holds some. It runs the code the service worker shares, lib/offline-core.mjs, in the page. */
import { readFileSync } from "node:fs";

const CORE = readFileSync(new URL("../lib/offline-core.mjs", import.meta.url), "utf8");

/** Keeps the chapters at `urls` in the browser of `page` (Playwright), which is on the site. */
export const keepChapters = (page, urls) =>
  page.evaluate(
    async ([source, wanted]) => {
      const core = await import(URL.createObjectURL(new Blob([source], { type: "text/javascript" })));
      const get = (url, init) => fetch(url, init);
      const manifest = await core.readManifest(get);
      const entries = core.allEntries(manifest).filter((e) => wanted.includes(e.url));
      await core.saveEntries(caches, manifest.build, entries, get);
    },
    [CORE, urls],
  );
