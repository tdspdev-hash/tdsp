import "server-only";
import type { MembershipState } from "@/lib/data/membership";
import type { Locale } from "@/lib/i18n/config";
import { hasEntitlement } from "@/lib/membership/entitlements";
import { ENTITLEMENT_FOR_TYPE } from "@/lib/service-requests/config";
import type { Training } from "@/lib/training/config";
import { demoTraining, demoTrainingEnabled } from "@/lib/training/demo";

/**
 * Member training. No training programme or registration tables exist yet, so live mode is "unavailable" (nothing is shown
 * as a real programme). Live members whose category has no approved training entitlement are "restricted" (pending approval).
 * Demo records need the explicit non-production opt-in in lib/training/demo.ts.
 */
export type TrainingState = { kind: "demo"; rows: Training[] } | { kind: "restricted" } | { kind: "unavailable" };

export function getTraining(lang: Locale, m: Extract<MembershipState, { kind: "active" }>): TrainingState {
  if (demoTrainingEnabled()) return { kind: "demo", rows: demoTraining(lang) };
  return hasEntitlement({ status: "active", entitlements: m.entitlements }, ENTITLEMENT_FOR_TYPE.training) ? { kind: "unavailable" } : { kind: "restricted" };
}
export function getTrainingItem(lang: Locale, id: string): Training | null {
  return demoTrainingEnabled() ? (demoTraining(lang).find((t) => t.id === id) ?? null) : null;
}
