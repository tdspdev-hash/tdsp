import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { BUSINESS_STAGES, BUSINESS_STRUCTURES, BUSINESS_TYPES, REGISTRATION_TYPES, VERIFICATION_STATUSES, type Business } from "@/lib/entrepreneurship/config";

/**
 * The signed-in member's OWN businesses, through get_my_businesses (migration 0017). The function uses auth.uid(), refuses non-members and
 * never returns staff notes. No demo data: an empty list is shown as an honest empty state.
 */
export type BusinessesState =
  | { kind: "available"; rows: Business[] }
  /** Migration 0017 is not applied in this environment: no feature yet. Not a failure. */
  | { kind: "unavailable" }
  | { kind: "error" };

const NOT_THERE = ["PGRST202", "PGRST205", "42883", "42P01"];
type Row = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" ? v : null);
const num = (v: unknown) => (typeof v === "number" ? v : null);
const inList = <T extends readonly string[]>(list: T, v: unknown): T[number] | null => (typeof v === "string" && (list as readonly string[]).includes(v) ? (v as T[number]) : null);

function toBusiness(x: Row): Business | null {
  const status = inList(VERIFICATION_STATUSES, x.verification_status);
  const reg = inList(REGISTRATION_TYPES, x.registration_type);
  if (typeof x.id !== "string" || typeof x.business_name !== "string" || !status || !reg || typeof x.created_at !== "string" || typeof x.updated_at !== "string") return null;
  return {
    id: x.id, business_name: x.business_name, business_description: str(x.business_description),
    business_type: inList(BUSINESS_TYPES, x.business_type), business_structure: inList(BUSINESS_STRUCTURES, x.business_structure), business_stage: inList(BUSINESS_STAGES, x.business_stage),
    industry: str(x.industry), year_established: num(x.year_established), registration_type: reg, registration_authority: str(x.registration_authority),
    registration_number: str(x.registration_number), registration_date: str(x.registration_date), registration_note: str(x.registration_note),
    region_id: num(x.region_id), district_id: num(x.district_id), village_ward: str(x.village_ward), physical_address: str(x.physical_address),
    phone: str(x.phone), email: str(x.email), website: str(x.website), main_products: str(x.main_products), target_customers: str(x.target_customers),
    number_of_employees: num(x.number_of_employees), value_chain_key: str(x.value_chain_key), challenges: str(x.challenges),
    verification_status: status, member_feedback: str(x.member_feedback), submitted_at: str(x.submitted_at), reviewed_at: str(x.reviewed_at),
    created_at: x.created_at, updated_at: x.updated_at,
  };
}

export const getMyBusinesses = cache(async (): Promise<BusinessesState> => {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_my_businesses");
  if (error) return NOT_THERE.includes(error.code ?? "") ? { kind: "unavailable" } : { kind: "error" };
  if (!Array.isArray(data)) return { kind: "error" };
  return { kind: "available", rows: data.map((r) => toBusiness(r as Row)).filter((b): b is Business => b !== null) };
});

/** One own business, or null (an unknown id and someone else's id look the same). */
export async function getMyBusiness(id: string): Promise<{ business: Business | null } | "error"> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { business: null };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_my_businesses", { p_id: id });
  if (error) return NOT_THERE.includes(error.code ?? "") ? { business: null } : "error";
  return { business: Array.isArray(data) && data[0] ? toBusiness(data[0] as Row) : null };
}

export type RefOption = { id: number; name: string; regionId?: number };
export type ValueChainOption = { key: string; name_sw: string; name_en: string };
export type ReferenceData = { regions: RefOption[]; districts: RefOption[]; valueChains: ValueChainOption[] };

/** Approved reference lists (public, non-personal tables). Empty until TDSP supplies them: the form then offers no choices and says so. Nothing is hard-coded. */
export const getBusinessReference = cache(async (): Promise<ReferenceData> => {
  const supabase = await createClient();
  const [r, d, v] = await Promise.all([
    supabase.from("ref_regions").select("id,name").order("name"),
    supabase.from("ref_districts").select("id,name,region_id").order("name"),
    supabase.from("value_chains").select("key,name_sw,name_en").eq("active", true).order("sort").order("name_en"),
  ]);
  return {
    regions: (r.data ?? []).map((x) => ({ id: Number(x.id), name: String(x.name) })),
    districts: (d.data ?? []).map((x) => ({ id: Number(x.id), name: String(x.name), regionId: Number(x.region_id) })),
    valueChains: (v.data ?? []).map((x) => ({ key: String(x.key), name_sw: String(x.name_sw), name_en: String(x.name_en) })),
  };
});
