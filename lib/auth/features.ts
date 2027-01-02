import type { MemberSectionKey } from "@/components/member/sections";
import { demoDataOn } from "@/lib/demo-data/gate";

/**
 * THE one place that says what each member page needs. Display and page guards read this; the database enforces
 * (migrations 0005, 0009). Categories are NOT roles: access = active membership (status) + baseline + APPROVED
 * entitlements returned by the server. Default-deny: a feature with no approved entitlement is locked.
 *
 * baseline  = every ACTIVE member, any category (Jobs is baseline by agreement; so are the account pages).
 * entitled  = needs an approved category entitlement. `entitlement: null` means no key exists/approved yet: locked.
 */
export const MEMBER_FEATURES = {
  dashboard: { tier: "baseline" },
  profile: { tier: "baseline" },
  membership: { tier: "baseline" },
  requests: { tier: "baseline" },
  notifications: { tier: "baseline" },
  settings: { tier: "baseline" },
  jobs: { tier: "baseline" },
  /** Ujasiriamali: open to every ACTIVE member of any category (Kawaida, Hai, Premium). Optional participation; no entitlement. */
  entrepreneurship: { tier: "baseline" },
  markets: { tier: "entitled", entitlement: "member.market_links" },
  training: { tier: "entitled", entitlement: "member.training.general" },
  documents: { tier: "entitled", entitlement: null },
} as const satisfies Record<MemberSectionKey, { tier: "baseline" } | { tier: "entitled"; entitlement: string | null }>;

export type FeatureAccess = { status: string; entitlements: readonly { key: string }[] };

/** True only for an ACTIVE membership that holds the feature (baseline, or an approved entitlement). */
export function canUseFeature(access: FeatureAccess, key: MemberSectionKey): boolean {
  if (access.status !== "active") return false;
  const f: { tier: string; entitlement?: string | null } = MEMBER_FEATURES[key];
  if (f.tier === "baseline") return true;
  return f.entitlement != null && access.entitlements.some((e) => e.key === f.entitlement);
}

/** Section keys the member does NOT currently hold (for locked states in navigation). */
export const lockedFeatures = (access: FeatureAccess): MemberSectionKey[] =>
  (Object.keys(MEMBER_FEATURES) as MemberSectionKey[]).filter((k) => !canUseFeature(access, k));

/** Sections whose pages show isolated demo data in design mode (never in production): no padlock while that data is on. */
const DEMO_OPEN = [["markets", "MARKETS"], ["training", "TRAINING"], ["documents", "DOCUMENTS"]] as const;
/** The padlocks shown to a member with these entitlements, in the menu and on the dashboard's quick actions. */
export const memberLocks = (entitlements: FeatureAccess["entitlements"]) =>
  lockedFeatures({ status: "active", entitlements }).filter((k) => !DEMO_OPEN.some(([key, f]) => key === k && demoDataOn(f)));
