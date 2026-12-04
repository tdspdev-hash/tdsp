"use client";

/**
 * Browser-side auth helpers (Supabase Auth, email + password).
 *
 * STATUS: the live project exists with migration 0001 applied, but sign-in,
 * sign-up and reset have not yet been exercised end to end against it. Without
 * NEXT_PUBLIC_SUPABASE_* these return "not_configured" and make no network calls.
 *
 * Authentication only proves identity. A successful sign-in must never be
 * treated as approved membership; membership status is checked on the server
 * and enforced by RLS (a later stage, pending the approved migration).
 */
import { createClient } from "@/lib/supabase/client";
import { getSupabaseEnv } from "@/lib/supabase/env";
import type { Locale } from "@/lib/i18n/config";
import { MEMBERSHIP_FEATURES } from "@/lib/membership/features";
import type { ProfileValues, RegisterValues } from "@/lib/validation/auth";
import { uploadApplicantPhoto } from "./applicantDetails";

export type AuthResult =
  | { status: "ok"; reference?: string; photo?: "uploaded" | "pending" | "failed" }
  | { status: "not_configured" }
  | { status: "already_registered" }
  | { status: "invalid_credentials" }
  | { status: "email_not_confirmed" }
  | { status: "account_inactive" }
  | { status: "rate_limited" }
  | { status: "error" };

/** Supabase limits how many auth emails it sends (the default sender allows very few per hour). */
function isRateLimited(error: { status?: number; code?: string }) {
  return error.status === 429 || error.code === "over_email_send_rate_limit" || error.code === "over_request_rate_limit";
}

/** Nine digits typed after the fixed +255 prefix, with or without a leading 0. */
const toTzPhone = (v: string) => `+255${v.replace(/[\s-]/g, "").replace(/^0/, "")}`;

export async function registerMember(values: RegisterValues, lang: Locale): Promise<AuthResult> {
  if (!getSupabaseEnv()) return { status: "not_configured" };
  try {
    const supabase = createClient();
    const { data, error } = await supabase.auth.signUp({
      email: values.email,
      password: values.password,
      options: {
        // The confirmation email returns to our callback route (must be allowed in Supabase Auth redirect URLs).
        emailRedirectTo: `${window.location.origin}/${lang}/auth/confirm`,
        // Registration details are carried as user metadata for a later
        // database trigger to copy into a profile table (proposal pending).
        // Metadata is user-editable and is never used for authorisation.
        data: {
          full_name: values.fullName,
          gender: values.gender || null,
          phone: toTzPhone(values.phone),
          adult: values.adult,
          region: values.region,
          district: values.district,
          ward: values.ward,
          village: values.village || null,
          occupation: values.occupation || null,
          applicant_type: values.applicantType,
          // A request only (user metadata is editable and never trusted). The database ignores unknown keys
          // until the approved submit function validates and stores the category.
          requested_category: values.membershipCategory,
          // Private administrative details (off unless the 0003 migration is live; see lib/membership/features.ts).
          // Sign-up has no session yet, so they travel here over TLS; the database trigger copies them into a
          // restricted table and removes them from this metadata at once.
          ...(MEMBERSHIP_FEATURES.dateOfBirth ? { date_of_birth: values.dateOfBirth } : {}),
          ...(MEMBERSHIP_FEATURES.identification ? { id_type: values.idType, id_number: values.idNumber.trim() } : {}),
          applicant_type_other: values.applicantType === "other" ? values.applicantTypeOther : null,
        },
      },
    });
    if (error) {
      if (isRateLimited(error)) return { status: "rate_limited" };
      if (/already/i.test(error.message)) return { status: "already_registered" };
      return { status: "error" };
    }
    // With email confirmation on, an existing address returns no identities.
    if (data.user && data.user.identities?.length === 0) {
      return { status: "already_registered" };
    }
    // With email confirmation ON (the expected setting) there is no session yet: the application is
    // submitted, and the photograph uploaded, after the first confirmed sign-in, from the account page.
    // If Supabase did return a session, the identity is already verified, so do both now.
    const wantsPhoto = MEMBERSHIP_FEATURES.photograph && !!values.photo;
    let photo: "uploaded" | "pending" | "failed" | undefined = wantsPhoto ? "pending" : undefined;
    if (data.session) {
      if (wantsPhoto && values.photo) photo = (await uploadApplicantPhoto(values.photo)) === "ok" ? "uploaded" : "failed";
      const submitted = await submitApplication();
      if (submitted.status === "submitted") return { status: "ok", reference: submitted.reference, photo };
    }
    return { status: "ok", photo };
  } catch {
    return { status: "error" };
  }
}

export type ApplicationResult =
  | { status: "submitted"; reference: string }
  | { status: "not_configured" }
  | { status: "application_exists" }
  | { status: "profile_incomplete" }
  | { status: "private_details_incomplete" }
  | { status: "under_minimum_age" }
  | { status: "minimum_age_not_configured" }
  | { status: "identity_unverified" }
  | { status: "invalid" }
  | { status: "error" };

/**
 * Submits the signed-in user's membership application (database function, signed-in only).
 * Name, phone and location come from their own profile, the applicant type and age confirmation
 * from their sign-up answers; the server validates them again. Never shows raw database messages.
 */
export async function submitApplication(): Promise<ApplicationResult> {
  if (!getSupabaseEnv()) return { status: "not_configured" };
  try {
    const { data, error } = await createClient().rpc("submit_membership_application");
    if (error) {
      const m = error.message ?? "";
      if (/application_exists/.test(m)) return { status: "application_exists" };
      if (/profile_incomplete/.test(m)) return { status: "profile_incomplete" };
      if (/private_details_incomplete/.test(m)) return { status: "private_details_incomplete" };
      if (/under_minimum_age/.test(m)) return { status: "under_minimum_age" };
      if (/minimum_age_not_configured/.test(m)) return { status: "minimum_age_not_configured" };
      if (/identity_unverified|not_authenticated/.test(m)) return { status: "identity_unverified" };
      if (/invalid_applicant_type|applicant_type_other_required|adult_required/.test(m)) return { status: "invalid" };
      return { status: "error" };
    }
    return typeof data === "string" && data ? { status: "submitted", reference: data } : { status: "error" };
  } catch {
    return { status: "error" };
  }
}

export async function signInMember(email: string, password: string): Promise<AuthResult> {
  if (!getSupabaseEnv()) return { status: "not_configured" };
  try {
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      // Prefer the stable error code; keep the message match as a fallback.
      if (error.code === "email_not_confirmed") return { status: "email_not_confirmed" };
      if (error.code === "user_banned") return { status: "account_inactive" };
      if (error.code === "invalid_credentials" || /invalid/i.test(error.message)) {
        return { status: "invalid_credentials" };
      }
      return { status: "error" };
    }
    return { status: "ok" };
  } catch {
    return { status: "error" };
  }
}

export async function requestPasswordReset(email: string, lang: Locale): Promise<AuthResult> {
  if (!getSupabaseEnv()) return { status: "not_configured" };
  try {
    const supabase = createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/${lang}/auth/confirm?next=/${lang}/reset-password`,
    });
    if (error) return isRateLimited(error) ? { status: "rate_limited" } : { status: "error" };
    return { status: "ok" };
  } catch {
    return { status: "error" };
  }
}

/** Sets a new password for the signed-in (or recovery) session. */
export async function updatePassword(newPassword: string): Promise<AuthResult> {
  if (!getSupabaseEnv()) return { status: "not_configured" };
  try {
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    return error ? { status: "error" } : { status: "ok" };
  } catch {
    return { status: "error" };
  }
}

/** Saves the signed-in user's own profile. Succeeds only if a row was really updated. */
export async function updateProfile(userId: string, values: ProfileValues): Promise<AuthResult> {
  if (!getSupabaseEnv()) return { status: "not_configured" };
  try {
    const { data, error } = await createClient()
      .from("profiles")
      .update({
        full_name: values.fullName,
        phone: toTzPhone(values.phone),
        gender: values.gender || null,
        region: values.region,
        district: values.district,
        ward: values.ward,
        village: values.village || null,
        occupation: values.occupation || null,
        participation_areas: values.areas,
      })
      .eq("id", userId)
      .select("id");
    return error || !data?.length ? { status: "error" } : { status: "ok" };
  } catch {
    return { status: "error" };
  }
}

export async function signOutMember(): Promise<AuthResult> {
  if (!getSupabaseEnv()) return { status: "not_configured" };
  try {
    const supabase = createClient();
    const { error } = await supabase.auth.signOut();
    return error ? { status: "error" } : { status: "ok" };
  } catch {
    return { status: "error" };
  }
}
