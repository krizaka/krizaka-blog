"use client";

/* What this device holds for offline reading (krizaka-blog#211), as a store React reads with useSyncExternalStore: no effect, no
   fetch in a component. The Cache API is the source of truth (the caches `kz-saved-*`, lib/offline-core.mjs); the first subscriber
   loads the list, a removal updates it. The blog saves no new chapter: what a reader saved before stays readable and removable. */
import { listSaved, readManifest, removeSaved } from "./offline-core.mjs";

export type OfflineState = {
  /** `unsupported` where there is no service worker or Cache API. */
  status: "loading" | "idle" | "unsupported";
  saved: readonly string[];
};

const SERVER: OfflineState = { status: "loading", saved: [] };
let state: OfflineState = SERVER;
let started = false;
const listeners = new Set<() => void>();

const set = (next: Partial<OfflineState>) => {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
};

const supported = () => typeof caches !== "undefined" && "serviceWorker" in navigator;
const getJson = (url: string, init?: RequestInit) => fetch(url, init);

async function refresh() {
  try {
    set({ saved: await listSaved(caches, await readManifest(getJson)), status: "idle" });
  } catch {
    // offline with no manifest in reach: the list stays as it was
    set({ status: "idle" });
  }
}

export const offlineStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    if (!started) {
      started = true;
      if (supported()) void refresh();
      else set({ status: "unsupported" });
    }
    return () => {
      listeners.delete(listener);
    };
  },
  getSnapshot: () => state,
  getServerSnapshot: () => SERVER,

  async remove(urls: readonly string[]) {
    if (!supported()) return;
    await removeSaved(caches, [...urls]);
    await refresh();
  },
};
