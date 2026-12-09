"use client";

/**
 * Browser-side auth helpers (Supabase Auth, email + password; email verification by 6-digit codes that TDSP's own server emails, see app/actions/email-codes.ts).
 *
 * STATUS: the live project exists with migration 0001 applied, but sign-in,
 * sign-up and reset have not yet been exercised end to end against it. Without
 * NEXT_PUBLIC_SUPABASE_* these return "not_configured" and make no network calls.
 *
 * Authentication only proves identity. A successful sign-in must never be
 * treated as approved membership; membership status is checked on the server
 * and enforced by RLS (a later stage, pending the approved migration).
 */
import { LEGAL_VERSION } from "@/lib/legal";
import { createClient } from "@/lib/supabase/client";
import { getSupabaseEnv } from "@/lib/supabase/env";
import type { Locale } from "@/lib/i18n/config";
import { MEMBERSHIP_FEATURES } from "@/lib/membership/features";
import type { ProfileValues, RegisterValues } from "@/lib/validation/auth";
import { uploadApplicantPhoto, uploadIdDocument } from "./applicantDetails";
import { resetPasswordWithCodeAction, sendRecoveryCodeAction, sendSignupCodeAction, verifySignupCodeAction, type CodeActionResult } from "@/app/actions/email-codes";

export type AuthResult =
  | { status: "ok"; reference?: string; photo?: "uploaded" | "pending" | "failed"; idDocument?: "uploaded" | "failed"; needsCode?: boolean; /** false when the first code could not be sent (the person can ask again) */ codeSent?: boolean }
  /** The emailed 6-digit code is wrong or expired (Supabase answers both the same way). */
  | { status: "invalid_code" }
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
        // Registration details are carried as user metadata for a later
        // database trigger to copy into a profile table (proposal pending).
        // Metadata is user-editable and is never used for authorisation.
        data: {
          full_name: values.fullName,
          gender: values.gender || null,
          phone: toTzPhone(values.phone),
          adult: values.adult,
          // Which Terms and Privacy Policy text the person accepted (a record only; user metadata is never trusted for access).
          accepted_legal_version: values.terms ? LEGAL_VERSION : null,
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
    // Supabase's own email confirmation is OFF: sign-up returns a session, but the email is NOT verified yet.
    // TDSP emails a 6-digit code (server action); the application and photograph follow only after the code is accepted.
    if (data.session) {
      const sent = await sendSignupCodeAction(lang);
      return { status: "ok", needsCode: true, codeSent: sent.status === "ok", photo: wantsPhoto ? "pending" : undefined };
    }
    // No session means Supabase email confirmation is still switched on: its own link email applies instead.
    return { status: "ok", photo: wantsPhoto ? "pending" : undefined };
  } catch {
    return { status: "error" };
  }
}

/** With a verified session: upload the photograph (when collected) and submit the application. */
async function finishRegistration(photoFile: File | null | undefined, idDocFile?: File | null): Promise<{ reference?: string; photo?: "uploaded" | "pending" | "failed"; idDocument?: "uploaded" | "failed" }> {
  let photo: "uploaded" | "pending" | "failed" | undefined = photoFile ? "pending" : undefined;
  if (photoFile) photo = (await uploadApplicantPhoto(photoFile)) === "ok" ? "uploaded" : "failed";
  // A failed document upload does not stop the application; the member is told and can add it from the account page.
  const idDocument = idDocFile ? ((await uploadIdDocument(idDocFile)) === "ok" ? ("uploaded" as const) : ("failed" as const)) : undefined;
  const submitted = await submitApplication();
  return submitted.status === "submitted" ? { reference: submitted.reference, photo, idDocument } : { photo, idDocument };
}

/** Maps a server-action reply to the shapes the screens already know. */
function fromCode(r: CodeActionResult): AuthResult {
  switch (r.status) {
    case "ok": return { status: "ok" };
    case "not_configured": return { status: "not_configured" };
    case "invalid_code": return { status: "invalid_code" };
    case "rate_limited": return { status: "rate_limited" };
    default: return { status: "error" };
  }
}

/** Checks the emailed code for the signed-in person. With finish (sign-up) it then uploads the photograph and submits the application. */
export async function verifySignupCode(token: string, photoFile?: File | null, finish = true, idDocFile?: File | null): Promise<AuthResult> {
  try {
    const r = fromCode(await verifySignupCodeAction(token));
    if (r.status !== "ok") return r;
    // Only the sign-up flow submits the application; confirming later from the account page just verifies the email.
    return finish ? { status: "ok", ...(await finishRegistration(MEMBERSHIP_FEATURES.photograph ? photoFile : null, MEMBERSHIP_FEATURES.identification ? idDocFile : null)) } : { status: "ok" };
  } catch {
    return { status: "error" };
  }
}

/** Sends a fresh code to the signed-in person's own email. */
export async function resendSignupCode(lang: Locale): Promise<AuthResult> {
  try {
    return fromCode(await sendSignupCodeAction(lang));
  } catch {
    return { status: "error" };
  }
}

/** Forgot password step 2: the emailed code plus a new password. The server sets the password only after the code is accepted. */
export async function resetPasswordWithCode(email: string, code: string, newPassword: string): Promise<AuthResult> {
  try {
    return fromCode(await resetPasswordWithCodeAction(email, code, newPassword));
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

/** Forgot password step 1: emails a 6-digit code through TDSP's own SMTP. The reply is the same whether or not the address has an account. */
export async function requestPasswordReset(email: string, lang: Locale): Promise<AuthResult> {
  try {
    return fromCode(await sendRecoveryCodeAction(email, lang));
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
        // Only written when the form supplies it (Settings does). My Profile no longer collects areas, so the stored value is left alone.
        ...(values.areas ? { participation_areas: values.areas } : {}),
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

/**
 * Where a person who just signed in should land: the staff area for staff and administrators whose email is verified
 * (the database only honours a staff role after that), otherwise the account page. Only chooses a page; the staff pages
 * and the database still refuse anyone who is not allowed.
 */
export async function isStaffAccount(): Promise<boolean> {
  if (!getSupabaseEnv()) return false;
  try {
    const supabase = createClient();
    const { data } = await supabase.auth.getUser();
    if (!data.user) return false;
    const [roles, profile] = await Promise.all([
      supabase.from("user_roles").select("role").eq("user_id", data.user.id),
      supabase.from("profiles").select("email_verified_at").eq("id", data.user.id).maybeSingle(),
    ]);
    return !roles.error && (roles.data?.length ?? 0) > 0 && !profile.error && !!profile.data?.email_verified_at;
  } catch {
    return false;
  }
}
