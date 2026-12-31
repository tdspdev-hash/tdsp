import "server-only";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/server";
import { getOwnMembership } from "@/lib/data/membership";
import type { Locale } from "@/lib/i18n/config";
import { hasEntitlement } from "@/lib/membership/entitlements";
import { accountPath } from "@/lib/navigation";
import { memberPath } from "@/components/member/sections";
import { canUseFeature } from "@/lib/auth/features";
import type { MemberSectionKey } from "@/components/member/sections";

/**
 * Gate for every member route (call it in each page, not only the layout: layouts are not
 * re-run on client navigation). Signed out goes to login; signed in without an active
 * package (applicant, ended membership) goes to the account page. An approved member with no package yet ("free") may open the
 * dashboard only (`allowFree`); every other member page sends them back to it. If membership cannot be checked the caller gets
 * kind "error" and must show no member data.
 */
export async function requireMember(lang: Locale, { allowFree = false } = {}) {
  const user = await requireUser(lang);
  const membership = await getOwnMembership(user.id);
  // Not a member, or a membership that is suspended, ended or expired: no member pages, only the account page.
  if (membership.kind === "none" || membership.kind === "inactive") redirect(accountPath(lang));
  if (membership.kind === "free" && !allowFree) redirect(memberPath(lang, "dashboard"));
  return { user, membership };
}

/**
 * Gate for a page that belongs to one entitlement. Being an active member is not enough: the approved category
 * must include `key`. The data behind such a page must ALSO be protected in the database (never trust this alone).
 */
export async function requireEntitlement(lang: Locale, key: string) {
  const { user, membership } = await requireMember(lang);
  const allowed = membership.kind === "active" && hasEntitlement({ status: "active", entitlements: membership.entitlements }, key);
  return { user, membership, allowed };
}

/**
 * Central page gate: an active member who holds `key` (see lib/auth/features.ts). Baseline pages (Jobs included)
 * pass for every category; an entitled page returns allowed=false so the page shows its locked state, never data.
 */
export async function requireFeature(lang: Locale, key: MemberSectionKey) {
  const { user, membership } = await requireMember(lang);
  const allowed = membership.kind === "active" && canUseFeature({ status: "active", entitlements: membership.entitlements }, key);
  return { user, membership, allowed };
}
