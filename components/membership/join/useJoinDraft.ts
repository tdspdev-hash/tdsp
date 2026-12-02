import { useMemo, useSyncExternalStore } from "react";
import type { RegisterValues } from "@/lib/validation/auth";

const KEY = "tdsp-join-draft-v1";

/**
 * Fields kept in the browser TAB's sessionStorage so progress survives a language switch (the language
 * is a route, so the page reloads). Never stored: passwords, the 18+ confirmation and the declaration
 * (those must be deliberately re-entered each time). Cleared on a successful sign-up. Nothing leaves the browser.
 */
const SAFE = ["fullName", "gender", "phone", "email", "region", "district", "ward", "village", "applicantType", "applicantTypeOther", "occupation", "membershipCategory"] as const;

export type JoinDraft = { step: number; values: Partial<Pick<RegisterValues, (typeof SAFE)[number]>> };

let initial: { path: string; raw: string | null } | undefined;
/**
 * Read once per visit to a given page path, so typing (which keeps saving) never changes what the form
 * was started from. A different path (the language switch) always reads afresh.
 */
function getInitialRaw(path: string): string | null {
  if (!initial || initial.path !== path) {
    let raw: string | null = null;
    try {
      raw = window.sessionStorage.getItem(KEY);
    } catch {
      raw = null;
    }
    initial = { path, raw };
  }
  return initial.raw;
}

/** Forget the cached first read, so the next visit to the form (a client-side language switch) reads the draft afresh. */
export function resetInitialDraft() {
  initial = undefined;
}

/** The saved draft as the page first loaded (null on the server and when there is none). */
export function useInitialDraft(path: string): JoinDraft | null {
  const raw = useSyncExternalStore(() => () => {}, () => getInitialRaw(path), () => null);
  return useMemo(() => {
    try {
      const d = raw ? (JSON.parse(raw) as JoinDraft) : null;
      return d && typeof d.step === "number" && d.values ? d : null;
    } catch {
      return null;
    }
  }, [raw]);
}

export function saveDraft(step: number, values: Partial<RegisterValues>) {
  try {
    const kept: Record<string, unknown> = {};
    for (const k of SAFE) if (values[k] !== undefined) kept[k] = values[k];
    window.sessionStorage.setItem(KEY, JSON.stringify({ step, values: kept }));
  } catch {
    /* storage blocked: the form still works, it just cannot restore */
  }
}

export function clearDraft() {
  try {
    window.sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
