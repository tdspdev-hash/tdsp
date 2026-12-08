"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * Bookmarked vacancy ids for THIS browser tab session (frontend demo only: never a member account, never stored on a
 * server). Public and member Ajira pages share it, so a bookmark stays consistent across them. A Supabase provider
 * would replace read/write with a `saved_jobs` table.
 */
const KEY = "tdsp-demo-saved-jobs";
const EVT = "tdsp-saved-jobs";
let cache: { raw: string | null; list: string[] } = { raw: null, list: [] };
const EMPTY: string[] = [];

function read(): string[] {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (raw !== cache.raw) cache = { raw, list: raw ? (JSON.parse(raw) as string[]) : EMPTY };
    return cache.list;
  } catch { return EMPTY; }
}
const subscribe = (cb: () => void) => { window.addEventListener(EVT, cb); return () => window.removeEventListener(EVT, cb); };

export function useSavedJobs() {
  const saved = useSyncExternalStore(subscribe, read, () => EMPTY);
  const toggle = useCallback((id: string) => {
    const cur = read();
    const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
    try { sessionStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
    window.dispatchEvent(new Event(EVT));
  }, []);
  return { saved, toggle };
}
