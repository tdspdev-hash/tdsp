import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { REQUEST_STATUSES, SERVICE_TYPES, type RequestStatus, type ServiceRequest, type ServiceType } from "@/lib/service-requests/config";
import { demoAllowedTypes, demoEnabled, demoRequests } from "@/lib/service-requests/demo";
import type { MembershipState } from "@/lib/data/membership";

export type RequestsState =
  | { kind: "available"; mode: "live" | "demo"; rows: ServiceRequest[]; allowed: ServiceType[] }
  /** Migration 0007 is not applied: no feature yet. Not a failure. */
  | { kind: "unavailable"; allowed: ServiceType[] }
  | { kind: "error" };

const NOT_THERE = ["PGRST202", "PGRST205", "42883", "42P01"];
type Row = Record<string, unknown>;
const isType = (v: unknown): v is ServiceType => (SERVICE_TYPES as readonly string[]).includes(String(v));
const isStatus = (v: unknown): v is RequestStatus => (REQUEST_STATUSES as readonly string[]).includes(String(v));

export function toRequest(x: Row): ServiceRequest | null {
  if (typeof x.id !== "string" || typeof x.reference !== "string" || !isType(x.service_type) || !isStatus(x.status) || typeof x.created_at !== "string") return null;
  return {
    id: x.id,
    reference: x.reference,
    type: x.service_type,
    subject: typeof x.subject === "string" ? x.subject : "",
    description: typeof x.description === "string" ? x.description : null,
    status: x.status,
    stage: typeof x.stage === "string" && x.stage ? x.stage : null,
    createdAt: x.created_at,
    updatedAt: typeof x.updated_at === "string" ? x.updated_at : null,
  };
}

/**
 * What the signed-in ACTIVE member may request. Decision D-8: all six categories are open to every active member
 * (the database function submit_service_request enforces active membership; it no longer checks per-type entitlements).
 * Demo mode keeps its category illustration.
 */
export function allowedFor(m: Extract<MembershipState, { kind: "active" }>): ServiceType[] {
  return demoEnabled() ? demoAllowedTypes(m.category) : [...SERVICE_TYPES];
}

/** The member's own requests only (the database function uses auth.uid()). Demo fixtures only when demo mode is on. */
export const getMyRequests = cache(async (m: Extract<MembershipState, { kind: "active" }>): Promise<RequestsState> => {
  const allowed = allowedFor(m);
  if (demoEnabled()) return { kind: "available", mode: "demo", rows: demoRequests(m.category), allowed };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_my_service_requests");
  if (error) return NOT_THERE.includes(error.code ?? "") ? { kind: "unavailable", allowed } : { kind: "error" };
  if (!Array.isArray(data)) return { kind: "error" };
  return { kind: "available", mode: "live", rows: data.map(toRequest).filter((r): r is ServiceRequest => r !== null), allowed };
});

/** One own request, or null (unknown id and someone else's id look the same). */
export async function getMyRequest(m: Extract<MembershipState, { kind: "active" }>, id: string): Promise<{ mode: "live" | "demo"; request: ServiceRequest | null } | "error"> {
  if (demoEnabled()) return { mode: "demo", request: demoRequests(m.category).find((r) => r.id === id) ?? null };
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { mode: "live", request: null };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_my_service_request", { p_id: id });
  if (error) return NOT_THERE.includes(error.code ?? "") ? { mode: "live", request: null } : "error";
  return { mode: "live", request: Array.isArray(data) && data[0] ? toRequest(data[0] as Row) : null };
}
