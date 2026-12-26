import { z } from "zod";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { MEMBERSHIP_CATEGORY_KEYS } from "@/lib/membership/categories";
import { isValidDob } from "@/lib/membership/dob";
import { ID_TYPE_KEYS, isValidIdNumber } from "@/lib/membership/identification";
import { MEMBERSHIP_FEATURES } from "@/lib/membership/features";
import { checkIdDocument } from "@/lib/membership/idDocument";
import { checkPhoto } from "@/lib/membership/photo";

/** Tanzanian number typed after the fixed +255 prefix: nine digits, with or without a leading 0. */
const PHONE_PATTERN = /^0?[0-9]{9}$/;

export const AREA_KEYS = [
  "agriculture",
  "technology",
  "business",
  "education",
  "health",
  "environment",
  "digital",
  "other",
] as const;

export const GENDER_KEYS = ["male", "female", "none"] as const;
/** Registration asks Me / Ke only (the membership form). A profile may still hold "none". */
export const REGISTER_GENDER_KEYS = ["male", "female"] as const;

/** Applicant type, from the membership form ("Kazi/Shughuli Kuu"). Stored as these exact keys. */
export const APPLICANT_TYPE_KEYS = [
  "farmer",
  "livestock_keeper",
  "fisher",
  "entrepreneur",
  "group",
  "ngo",
  "company_institution",
  "other",
] as const;
/** Types that are not one person: they list representatives and pay their own joining fee. */
export const isOrganisationType = (t: unknown) => t === "group" || t === "ngo" || t === "company_institution";

/** Registration form (Phase A: email + password; phone is the required contact number). Messages come from the active language. */
/**
 * `assisted`: an agent registers the person, so email is optional and there is no password. `skipPhoto`: the server
 * checks the other fields first; the file itself goes straight to private storage and is checked there.
 */
export function createRegisterSchema(e: Dictionary["join"]["errors"], { assisted = false, skipPhoto = false } = {}) {
  return z
    .object({
      fullName: z.string().trim().min(1, e.fullNameRequired).max(200),
      /** Collected only when the feature switch is on (see lib/membership/features.ts); otherwise ignored. */
      dateOfBirth: z.string().superRefine((v, ctx) => {
        if (!MEMBERSHIP_FEATURES.dateOfBirth) return;
        if (!v) ctx.addIssue({ code: "custom", message: e.dobRequired });
        else if (!isValidDob(v)) ctx.addIssue({ code: "custom", message: e.dobInvalid });
      }),
      /** Identification (one type and its number), collected only when the feature switch is on. */
      idType: z.string().superRefine((v, ctx) => {
        if (MEMBERSHIP_FEATURES.identification && !(ID_TYPE_KEYS as readonly string[]).includes(v)) ctx.addIssue({ code: "custom", message: e.idTypeRequired });
      }),
      idNumber: z.string().superRefine((v, ctx) => {
        if (!MEMBERSHIP_FEATURES.identification) return;
        if (!v.trim()) ctx.addIssue({ code: "custom", message: e.idNumberRequired });
        else if (!isValidIdNumber(v)) ctx.addIssue({ code: "custom", message: e.idNumberInvalid });
      }),
      /** The chosen photograph (kept in the browser until it can be uploaded to the private bucket). */
      photo: z.custom<File | null>().superRefine((f, ctx) => {
        if (!MEMBERSHIP_FEATURES.photograph || skipPhoto) return;
        if (!f) return ctx.addIssue({ code: "custom", message: e.photoRequired });
        const c = checkPhoto(f);
        if (c !== "ok") ctx.addIssue({ code: "custom", message: c === "type" ? e.photoType : c === "size" ? e.photoSize : e.photoEmpty });
      }),
      /** The identification document (scan or photo of the NIDA, Voter ID or Driving Licence); kept in the browser until it can be uploaded to the private bucket. */
      idDocument: z.custom<File | null>().superRefine((f, ctx) => {
        // An agent registers the person without their session, so the document is added by the member later (account page).
        if (!MEMBERSHIP_FEATURES.identification || skipPhoto || assisted) return;
        if (!f) return ctx.addIssue({ code: "custom", message: e.idDocRequired });
        const c = checkIdDocument(f);
        if (c !== "ok") ctx.addIssue({ code: "custom", message: c === "type" ? e.idDocType : c === "size" ? e.idDocSize : e.idDocEmpty });
      }),
      gender: z.string().refine((v) => (REGISTER_GENDER_KEYS as readonly string[]).includes(v), e.genderRequired),
      phone: z
        .string()
        .trim()
        .min(1, e.phoneRequired)
        .refine((v) => PHONE_PATTERN.test(v.replace(/[\s-]/g, "")), e.phoneInvalid),
      email: z.string().trim().superRefine((v, ctx) => {
        if (!v) { if (!assisted) ctx.addIssue({ code: "custom", message: e.emailRequired }); }
        else if (!z.email().safeParse(v).success) ctx.addIssue({ code: "custom", message: e.emailInvalid });
      }),
      region: z.string().trim().min(1, e.regionRequired),
      district: z.string().trim().min(1, e.districtRequired),
      ward: z.string().trim().min(1, e.wardRequired),
      village: z.string().trim(),
      applicantType: z.string().refine((v) => (APPLICANT_TYPE_KEYS as readonly string[]).includes(v), e.applicantTypeRequired),
      applicantTypeOther: z.string().trim().max(100),
      occupation: z.string().trim().max(200),
      /** Requested subscription category (a request, validated again by the server function when it exists). */
      membershipCategory: z.string().refine((v) => (MEMBERSHIP_CATEGORY_KEYS as readonly string[]).includes(v), e.categoryRequired),
      password: z.string().refine((v) => assisted || v.length >= 8, e.passwordShort),
      confirmPassword: z.string(),
      adult: z.boolean().refine((v) => v === true, e.adultRequired),
      consent: z.boolean().refine((v) => v === true, e.consentRequired),
      /** Terms and Privacy acceptance (self-registration only; an agent records the person's own consent separately). */
      terms: z.boolean().refine((v) => assisted || v === true, e.termsRequired),
    })
    .refine((v) => v.password === v.confirmPassword, {
      path: ["confirmPassword"],
      message: e.passwordMismatch,
    })
    .refine((v) => v.applicantType !== "other" || v.applicantTypeOther.length > 0, {
      path: ["applicantTypeOther"],
      message: e.applicantTypeOtherRequired,
    });
}
export type RegisterValues = z.infer<ReturnType<typeof createRegisterSchema>>;

/** A signed-in user's own profile. Limits match the checks on public.profiles. */
export function createProfileSchema(e: Dictionary["join"]["errors"] & { fullNameRequired: string }) {
  return z.object({
    fullName: z.string().trim().min(1, e.fullNameRequired).max(200),
    phone: z
      .string()
      .trim()
      .min(1, e.phoneRequired)
      .refine((v) => PHONE_PATTERN.test(v.replace(/[\s-]/g, "")), e.phoneInvalid),
    gender: z.enum(["", ...GENDER_KEYS]),
    region: z.string().trim().min(1, e.regionRequired).max(100),
    district: z.string().trim().min(1, e.districtRequired).max(100),
    ward: z.string().trim().min(1, e.wardRequired).max(100),
    village: z.string().trim().max(100),
    occupation: z.string().trim().max(200),
    areas: z.array(z.enum(AREA_KEYS)).optional(),
  });
}
export type ProfileValues = z.infer<ReturnType<typeof createProfileSchema>>;

export function createLoginSchema(e: Dictionary["login"]["errors"]) {
  return z.object({
    email: z.string().trim().min(1, e.emailRequired).pipe(z.email(e.emailInvalid)),
    password: z.string().min(1, e.passwordRequired),
  });
}
export type LoginValues = z.infer<ReturnType<typeof createLoginSchema>>;

export function createForgotSchema(e: Dictionary["forgot"]["errors"]) {
  return z.object({
    email: z.string().trim().min(1, e.emailRequired).pipe(z.email(e.emailInvalid)),
  });
}
export type ForgotValues = z.infer<ReturnType<typeof createForgotSchema>>;

export function createResetSchema(e: Dictionary["reset"]["errors"]) {
  return z
    .object({
      password: z.string().min(8, e.passwordShort),
      confirmPassword: z.string(),
    })
    .refine((v) => v.password === v.confirmPassword, { path: ["confirmPassword"], message: e.passwordMismatch });
}
export type ResetValues = z.infer<ReturnType<typeof createResetSchema>>;
