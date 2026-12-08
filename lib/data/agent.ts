import "server-only";
import { cache } from "react";
import { isPersonId } from "@/lib/agent/config";
import { toMembershipState, type MembershipState } from "@/lib/data/membership";
import type { MemberNotification, NotificationCategory } from "@/lib/data/notifications-types";
import { toRequest } from "@/lib/data/service-requests";
import type { ServiceRequest } from "@/lib/service-requests/config";
import { createClient } from "@/lib/supabase/server";

/** Everything here goes through database functions that check the caller; none of it reads a table directly. */
export type AgentState = { status: "none" | "active" | "suspended" | "ended"; people: number; limit: number };

export const getAgentState = cache(async (): Promise<AgentState> => {
  const { data, error } = await (await createClient()).rpc("get_my_agent_state");
  const r = data as Partial<AgentState> | null;
  // Not applied, not signed in or failed: nobody is treated as an agent.
  if (error || !r || !["active", "suspended", "ended"].includes(String(r.status))) return { status: "none", people: 0, limit: 0 };
  return { status: r.status as AgentState["status"], people: Number(r.people) || 0, limit: Number(r.limit) || 0 };
});

export type AgentPerson = { id: string; name: string; phone: string | null; registeredAt: string; reference: string | null; application: string | null; memberNumber: string | null; memberStatus: string | null };

export const listMyPeople = cache(async (): Promise<AgentPerson[] | null> => {
  const { data, error } = await (await createClient()).rpc("agent_list_clients");
  if (error || !Array.isArray(data)) return null;
  return data.map((r) => ({ id: r.client_id, name: r.full_name, phone: r.phone, registeredAt: r.registered_at, reference: r.application_reference, application: r.application_status, memberNumber: r.member_number, memberStatus: r.member_status }));
});

export type PersonOverview = {
  profile: { full_name: string; phone: string | null; gender: string | null; region: string | null; district: string | null; ward: string | null; village: string | null; occupation: string | null; participation_areas: string[]; email: string | null };
  membership: MembershipState;
  application: { reference: string; status: "submitted" | "needs_correction" | "approved" | "rejected"; reviewNote: string | null; createdAt: string; reviewedAt: string | null } | null;
  details: { dateOfBirth: boolean; identification: boolean; photo: boolean };
  notifications: MemberNotification[];
  requests: ServiceRequest[];
};

/** One assigned person, or null (someone else's person and an unknown id look the same). Recorded in the audit log. */
export const getPerson = cache(async (id: string): Promise<PersonOverview | null> => {
  if (!isPersonId(id)) return null;
  const { data, error } = await (await createClient()).rpc("agent_client_overview", { p_client: id });
  if (error || !data) return null;
  const r = data as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- one jsonb answer, mapped field by field below
  return {
    profile: { ...r.profile, participation_areas: [] },
    membership: toMembershipState(r.access),
    application: r.application ? { reference: r.application.reference, status: r.application.status, reviewNote: r.application.review_note, createdAt: r.application.created_at, reviewedAt: r.application.reviewed_at } : null,
    details: { dateOfBirth: Boolean(r.details?.date_of_birth), identification: Boolean(r.details?.identification), photo: Boolean(r.details?.photo) },
    notifications: (r.notifications ?? []).map((n: Record<string, string | null>) => ({ id: n.id!, category: n.category as NotificationCategory, title: n.title!, body: n.body, link: null, createdAt: n.created_at!, readAt: n.read_at })),
    requests: (r.requests ?? []).map(toRequest).filter((x: ServiceRequest | null): x is ServiceRequest => x !== null),
  };
});

export type AgentRow = { id: string; name: string; phone: string | null; status: "active" | "suspended" | "ended"; since: string; people: number; limit: number };

/** Staff page: needs the agents.manage permission, otherwise null. */
export async function listAgents(): Promise<AgentRow[] | null> {
  const { data, error } = await (await createClient()).rpc("admin_list_agents");
  if (error || !Array.isArray(data)) return null;
  return data.map((r) => ({ id: r.user_id, name: r.full_name ?? "", phone: r.phone, status: r.status, since: r.appointed_at, people: r.people, limit: r.people_limit }));
}
