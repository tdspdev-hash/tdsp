/**
 * Ujasiriamali (member business profiles). Shared by server and client code; holds no data and no secrets.
 * Business types, structures and stages are GENERIC neutral options, NOT official TDSP classifications (none has been supplied).
 * Authorisation lives in the database (migration 0017); nothing here grants access.
 */
export const BUSINESS_TYPES = ["production", "processing", "trading", "services", "mixed", "other"] as const;
export const BUSINESS_STRUCTURES = ["sole_proprietor", "partnership", "company", "cooperative", "group", "other"] as const;
export const BUSINESS_STAGES = ["idea", "startup", "growing", "established"] as const;
export const REGISTRATION_TYPES = ["formal", "informal", "other"] as const;
export const VERIFICATION_STATUSES = ["draft", "submitted", "under_review", "verified", "rejected", "requires_changes"] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];
export type RegistrationType = (typeof REGISTRATION_TYPES)[number];

/** What the member sees: the columns of get_my_businesses (no staff notes, no reviewer identity). */
export type Business = {
  id: string;
  business_name: string;
  business_description: string | null;
  business_type: (typeof BUSINESS_TYPES)[number] | null;
  business_structure: (typeof BUSINESS_STRUCTURES)[number] | null;
  business_stage: (typeof BUSINESS_STAGES)[number] | null;
  industry: string | null;
  year_established: number | null;
  registration_type: RegistrationType;
  registration_authority: string | null;
  registration_number: string | null;
  registration_date: string | null;
  registration_note: string | null;
  region_id: number | null;
  district_id: number | null;
  village_ward: string | null;
  physical_address: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  main_products: string | null;
  target_customers: string | null;
  number_of_employees: number | null;
  value_chain_key: string | null;
  challenges: string | null;
  verification_status: VerificationStatus;
  member_feedback: string | null;
  submitted_at: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
};

/** The same completeness rule as submit_my_business (the database stays the authority). */
export const SUBMIT_REQUIRED = ["business_type", "business_structure", "business_stage", "industry", "main_products", "physical_address"] as const;

export function missingForSubmit(b: Pick<Business, (typeof SUBMIT_REQUIRED)[number] | "registration_type" | "registration_authority" | "registration_number">): string[] {
  const miss: string[] = SUBMIT_REQUIRED.filter((k) => !b[k] || String(b[k]).trim() === "");
  if (b.registration_type === "formal") {
    if (!b.registration_authority) miss.push("registration_authority");
    if (!b.registration_number) miss.push("registration_number");
  }
  return miss;
}

/** Share (0-100) of the key details filled in for one business: the six submit fields plus, for a formal one, authority and number. */
export function completionPercent(b: Business): number {
  const need = SUBMIT_REQUIRED.length + (b.registration_type === "formal" ? 2 : 0);
  return Math.round(((need - missingForSubmit(b).length) / need) * 100);
}

/** Editing is refused by the database while staff review (submitted, under_review). */
export const isLocked = (s: VerificationStatus) => s === "submitted" || s === "under_review";
export const canSubmit = (s: VerificationStatus) => s === "draft" || s === "requires_changes" || s === "rejected";
