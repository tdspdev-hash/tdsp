import type { Entitlement } from "@/lib/membership/entitlements";

/**
 * Service requests ("Maombi ya Huduma"). Shared by server and client code; holds no data and no secrets.
 * The type list follows the Phase 1 service categories (03 section D). The ENTITLEMENT mapping below is a PROPOSAL:
 * it only decides which keys are checked. Access itself comes from the server (get_my_member_access, and the
 * database function that creates the request), never from this file and never from the browser.
 */
export const SERVICE_TYPES = ["membership", "project", "financial_linkage", "market", "training", "other"] as const;
export type ServiceType = (typeof SERVICE_TYPES)[number];

export const REQUEST_STATUSES = ["submitted", "in_review", "in_progress", "completed", "rejected"] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

/** Display groups: Yanaendelea = submitted, in_review, in_progress. */
export const STATUS_GROUPS = ["ongoing", "completed", "rejected"] as const;
export type StatusGroup = (typeof STATUS_GROUPS)[number];
export const groupOf = (s: RequestStatus): StatusGroup => (s === "completed" ? "completed" : s === "rejected" ? "rejected" : "ongoing");

/** PROPOSED (awaiting TDSP approval): the entitlement key a member needs for each service type. Keep in step with migration 0007. */
export const ENTITLEMENT_FOR_TYPE: Record<ServiceType, string> = {
  membership: "member.resources.basic",
  project: "member.opportunities.general",
  financial_linkage: "member.business_support",
  market: "member.market_links",
  training: "member.training.general",
  other: "member.professional_advice",
};

/** Types the member may request: those whose entitlement the server returned as approved (inheritance is applied server-side). */
export const allowedTypes = (entitlements: readonly Pick<Entitlement, "key">[]): ServiceType[] =>
  SERVICE_TYPES.filter((t) => entitlements.some((e) => e.key === ENTITLEMENT_FOR_TYPE[t]));

export type ServiceRequest = {
  id: string;
  reference: string;
  type: ServiceType;
  subject: string;
  description: string | null;
  status: RequestStatus;
  stage: string | null;
  createdAt: string;
  updatedAt: string | null;
  /** Demo fixtures only. Live requests never carry invented history. */
  demoHistory?: { at: string; status: RequestStatus }[];
};

export type RequestFilters = { group: StatusGroup | "all"; type: ServiceType | "all"; status: RequestStatus | "all"; query: string; typeLabel: (t: ServiceType) => string };

export const countStats = (rows: readonly ServiceRequest[]) => ({
  total: rows.length,
  completed: rows.filter((r) => r.status === "completed").length,
  ongoing: rows.filter((r) => groupOf(r.status) === "ongoing").length,
  rejected: rows.filter((r) => r.status === "rejected").length,
});

/** Applies tab, type, status and search (reference, service type name or subject). Pure, so it is unit-testable. */
export function filterRequests(rows: readonly ServiceRequest[], f: RequestFilters): ServiceRequest[] {
  const q = f.query.trim().toLowerCase();
  return rows.filter(
    (r) =>
      (f.group === "all" || groupOf(r.status) === f.group) &&
      (f.type === "all" || r.type === f.type) &&
      (f.status === "all" || r.status === f.status) &&
      (!q || [r.reference, r.subject, f.typeLabel(r.type)].some((v) => v.toLowerCase().includes(q))),
  );
}

export const pageCount = (total: number, size: number) => Math.max(1, Math.ceil(total / size));
