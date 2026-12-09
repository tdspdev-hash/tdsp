import type { MembershipCategoryKey } from "@/lib/membership/categories";
import type { Locale } from "@/lib/i18n/config";

/**
 * PROVISIONAL package benefits, kept apart from the fees. Written only from text TDSP has approved; each list is empty
 * until then, and an empty list shows "benefits being finalised". They are display text only: nothing here grants access.
 * Real access is decided by the database (member_has_entitlement), never by this file.
 * Not editable from the admin panel yet (a later change request); to add an approved benefit, add a line below and redeploy.
 * Never add loans, grants, guaranteed buyers, markets, jobs or money amounts.
 */
export const PACKAGE_BENEFITS: Record<MembershipCategoryKey, Record<Locale, string[]>> = {
  kawaida: { sw: [], en: [] },
  hai: { sw: [], en: [] },
  premium: { sw: [], en: [] },
};
