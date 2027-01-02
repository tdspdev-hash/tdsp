import { z } from "zod";
import type { OrganisationDictionary } from "@/lib/i18n/dictionaries/organisation-sw";
import { checkIdDocument } from "@/lib/membership/idDocument";
import { ID_TYPE_KEYS, isValidIdNumber } from "@/lib/membership/identification";
import { checkPhoto } from "@/lib/membership/photo";

/** A group or NGO writes two or three people on its one membership. */
export const MIN_REPRESENTATIVES = 2;
export const MAX_REPRESENTATIVES = 3;
/** A group's three leaders. Stored in Swahili whatever the screen language; screens show the translated name. */
export const GROUP_ROLES = ["Mwenyekiti", "Katibu", "Mweka Hazina"] as const;
export const ORGANISATION_BUCKET = "organisation-documents";

/** Keep in step with the table checks in migration 0038. */
export function createOrganisationSchema(e: OrganisationDictionary["errors"]) {
  const file = (ok: (f: File) => boolean) => z.custom<File>((f) => typeof File !== "undefined" && f instanceof File && ok(f), e.file);
  return z.object({
    orgType: z.enum(["group", "ngo", "institution"], e.required),
    name: z.string().trim().min(3, e.required).max(200),
    registrationNumber: z.string().trim().min(1, e.required).max(60),
    registeredOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, e.required),
    certificate: file((f) => checkIdDocument(f) === "ok"),
    authorisation: file((f) => checkIdDocument(f) === "ok"),
    representatives: z.array(z.object({
      fullName: z.string().trim().min(3, e.required).max(200),
      role: z.string().trim().min(2, e.required).max(60),
      phone: z.string().transform((v) => v.replace(/[\s-]/g, "").replace(/^0/, "")).pipe(z.string().regex(/^\d{9}$/, e.phone)),
      idType: z.enum(ID_TYPE_KEYS, e.required),
      idNumber: z.string().trim().refine(isValidIdNumber, e.idNumber),
      photo: file((f) => checkPhoto(f) === "ok"),
      idDocument: file((f) => checkIdDocument(f) === "ok"),
    })).min(MIN_REPRESENTATIVES).max(MAX_REPRESENTATIVES),
    consent: z.literal(true, e.consent),
  }).refine((v) => v.orgType !== "group" || v.representatives.length === GROUP_ROLES.length, { path: ["representatives"], message: e.required });
}
