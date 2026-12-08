import { z } from "zod";
import { BUSINESS_STAGES, BUSINESS_STRUCTURES, BUSINESS_TYPES, REGISTRATION_TYPES, missingForSubmit, type Business } from "@/lib/entrepreneurship/config";

/**
 * Business form schema. Messages are dictionary KEYS (portal.entrepreneurship.form.errors), never text. Mirrors the CHECK constraints
 * of migration 0017; the database stays the authority. Everything is a string in the form and converted by toPayload().
 */
const opt = <T extends z.ZodType>(s: T) => z.union([z.literal(""), s]);
const text = (max: number) => z.string().trim().max(max, { message: "textLong" });
const oneOf = <T extends readonly [string, ...string[]]>(v: T) => opt(z.enum(v, { message: "invalidOption" }));

export const businessSchema = z.object({
  business_name: z.string().trim().min(2, { message: "nameShort" }).max(200, { message: "nameLong" }),
  business_description: text(1000),
  business_type: oneOf(BUSINESS_TYPES),
  business_structure: oneOf(BUSINESS_STRUCTURES),
  business_stage: oneOf(BUSINESS_STAGES),
  industry: opt(z.string().trim().min(2, { message: "industryShort" }).max(120, { message: "textLong" })),
  year_established: opt(z.string().trim().regex(/^\d{4}$/, { message: "yearInvalid" }).refine((v) => Number(v) >= 1900 && Number(v) <= new Date().getFullYear(), { message: "yearInvalid" })),
  registration_type: z.enum(REGISTRATION_TYPES, { message: "invalidOption" }),
  registration_authority: text(200),
  registration_number: text(80),
  registration_date: opt(z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, { message: "dateInvalid" })),
  registration_note: text(500),
  region_id: opt(z.string().regex(/^\d+$/, { message: "numberInvalid" })),
  district_id: opt(z.string().regex(/^\d+$/, { message: "numberInvalid" })),
  village_ward: text(120),
  physical_address: text(300),
  phone: opt(z.string().trim().regex(/^\d{9}$/, { message: "phoneInvalid" })),
  email: opt(z.string().trim().max(254, { message: "emailInvalid" }).regex(/^[^@\s]+@[^@\s]+\.[^@\s]+$/, { message: "emailInvalid" })),
  website: opt(z.string().trim().max(200, { message: "websiteInvalid" }).regex(/^https?:\/\/\S+$/i, { message: "websiteInvalid" })),
  main_products: text(1000),
  target_customers: text(500),
  number_of_employees: opt(z.string().trim().regex(/^\d{1,6}$/, { message: "numberInvalid" })),
  value_chain_key: text(40),
  challenges: text(1000),
});
export type BusinessValues = z.infer<typeof businessSchema>;

export const emptyBusiness: BusinessValues = {
  business_name: "", business_description: "", business_type: "", business_structure: "", business_stage: "", industry: "", year_established: "",
  registration_type: "informal", registration_authority: "", registration_number: "", registration_date: "", registration_note: "",
  region_id: "", district_id: "", village_ward: "", physical_address: "", phone: "", email: "", website: "",
  main_products: "", target_customers: "", number_of_employees: "", value_chain_key: "", challenges: "",
};

/** Row from the database to form values (phone loses its +255 prefix: the form shows it as a fixed prefix). */
export function toValues(b: Business): BusinessValues {
  const s = (v: string | number | null) => (v === null || v === undefined ? "" : String(v));
  return {
    business_name: b.business_name, business_description: s(b.business_description), business_type: b.business_type ?? "", business_structure: b.business_structure ?? "",
    business_stage: b.business_stage ?? "", industry: s(b.industry), year_established: s(b.year_established), registration_type: b.registration_type,
    registration_authority: s(b.registration_authority), registration_number: s(b.registration_number), registration_date: s(b.registration_date), registration_note: s(b.registration_note),
    region_id: s(b.region_id), district_id: s(b.district_id), village_ward: s(b.village_ward), physical_address: s(b.physical_address),
    phone: (b.phone ?? "").replace(/^\+255/, ""), email: s(b.email), website: s(b.website), main_products: s(b.main_products), target_customers: s(b.target_customers),
    number_of_employees: s(b.number_of_employees), value_chain_key: s(b.value_chain_key), challenges: s(b.challenges),
  };
}

/** Form values to the p_data of save_my_business. Only these keys are sent; the function ignores everything else (verification fields cannot be set). */
export function toPayload(v: BusinessValues): Record<string, string> {
  const out: Record<string, string> = { ...v };
  out.phone = v.phone ? `+255${v.phone}` : "";
  return out;
}

/** Submit-time checks (completeness) as dictionary keys per field. Empty object = ready. */
export function submitErrors(v: BusinessValues): Partial<Record<keyof BusinessValues, "required" | "authorityRequired" | "numberRequired">> {
  const miss = missingForSubmit({ ...v, registration_type: v.registration_type, registration_authority: v.registration_authority || null, registration_number: v.registration_number || null,
    business_type: (v.business_type || null) as Business["business_type"], business_structure: (v.business_structure || null) as Business["business_structure"],
    business_stage: (v.business_stage || null) as Business["business_stage"], industry: v.industry || null, main_products: v.main_products || null, physical_address: v.physical_address || null });
  const e: Partial<Record<keyof BusinessValues, "required" | "authorityRequired" | "numberRequired">> = {};
  for (const k of miss) e[k as keyof BusinessValues] = k === "registration_authority" ? "authorityRequired" : k === "registration_number" ? "numberRequired" : "required";
  return e;
}
