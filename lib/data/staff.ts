import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export type StaffApplication = { id: string; reference: string; fullName: string; applicantType: string; requestedCategory: string | null; region: string | null; district: string | null; status: string; createdAt: string; reviewedAt: string | null };
export type StaffMember = { membershipId: string; userId: string; memberNumber: string; fullName: string | null; category: string | null; status: string; region: string | null; district: string | null; validUntil: string | null };
/** "allowed": the call worked. "forbidden": the database refused (42501). "error": anything else. */
export type StaffList<T> = { kind: "allowed"; rows: T[] } | { kind: "forbidden" } | { kind: "error" };
type Row = Record<string, unknown>;
const s = (v: unknown) => (typeof v === "string" ? v : null);

/** Every list is asked of the database, which checks the permission itself. */
export const listApplications = cache(async (status: string | null): Promise<StaffList<StaffApplication>> => {
  const { data, error } = await (await createClient()).rpc("staff_list_applications", { p_status: status ?? undefined, p_limit: 100, p_offset: 0 });
  if (error) return error.code === "42501" ? { kind: "forbidden" } : { kind: "error" };
  const rows = (data as Row[] | null ?? []).flatMap((x): StaffApplication[] =>
    typeof x.id === "string" && typeof x.reference === "string" && typeof x.status === "string" && typeof x.created_at === "string"
      ? [{ id: x.id, reference: x.reference, fullName: s(x.full_name) ?? "", applicantType: s(x.applicant_type) ?? "", requestedCategory: s(x.requested_category), region: s(x.region), district: s(x.district), status: x.status, createdAt: x.created_at, reviewedAt: s(x.reviewed_at) }]
      : []);
  return { kind: "allowed", rows };
});

/** One application for the Review page (migration 0029, DRAFT): includes the applicant's user id so their documents can be opened. "missing" = the database function is not installed yet. */
export type ApplicationDetail = { id: string; userId: string; reference: string; fullName: string; applicantType: string; applicantTypeOther: string | null; requestedCategory: string | null; region: string | null; district: string | null; ward: string | null; village: string | null; occupation: string | null; status: string; reviewNote: string | null; reviewedAt: string | null; createdAt: string };
export const getApplicationDetail = cache(async (id: string): Promise<{ kind: "ok"; value: ApplicationDetail } | { kind: "forbidden" } | { kind: "missing" } | { kind: "notfound" } | { kind: "error" }> => {
  const { data, error } = await (await createClient()).rpc("staff_application_detail" as never, { p_id: id } as never);
  if (error) return error.code === "42501" ? { kind: "forbidden" } : ["PGRST202", "42883"].includes(error.code ?? "") ? { kind: "missing" } : { kind: "error" };
  const x = (Array.isArray(data) ? data[0] : null) as Row | null;
  if (!x || typeof x.id !== "string") return { kind: "notfound" };
  return { kind: "ok", value: { id: x.id, userId: s(x.user_id) ?? "", reference: s(x.reference) ?? "", fullName: s(x.full_name) ?? "", applicantType: s(x.applicant_type) ?? "", applicantTypeOther: s(x.applicant_type_other), requestedCategory: s(x.requested_category), region: s(x.region), district: s(x.district), ward: s(x.ward), village: s(x.village), occupation: s(x.occupation), status: s(x.status) ?? "", reviewNote: s(x.review_note), reviewedAt: s(x.reviewed_at), createdAt: s(x.created_at) ?? "" } };
});

export const listMembers = cache(async (): Promise<StaffList<StaffMember>> => {
  const { data, error } = await (await createClient()).rpc("admin_list_members", { p_limit: 100, p_offset: 0 });
  if (error) return error.code === "42501" ? { kind: "forbidden" } : { kind: "error" };
  const rows = (data as Row[] | null ?? []).flatMap((x): StaffMember[] =>
    typeof x.membership_id === "string" && typeof x.user_id === "string" && typeof x.status === "string"
      ? [{ membershipId: x.membership_id, userId: x.user_id, memberNumber: s(x.member_number) ?? "", fullName: s(x.full_name), category: s(x.category), status: x.status, region: s(x.region), district: s(x.district), validUntil: s(x.valid_until) }]
      : []);
  return { kind: "allowed", rows };
});

export type Overview = Record<string, unknown>;
export const getOverview = cache(async (): Promise<{ kind: "allowed"; value: Overview } | { kind: "forbidden" } | { kind: "error" }> => {
  const { data, error } = await (await createClient()).rpc("admin_overview");
  if (error) return error.code === "42501" ? { kind: "forbidden" } : { kind: "error" };
  return data && typeof data === "object" && !Array.isArray(data) ? { kind: "allowed", value: data as Overview } : { kind: "error" };
});

// ---- Further staff reads. Every one is refused by the database itself when the person lacks the permission. ----
const failed = <T,>(code: string | undefined): StaffList<T> => (code === "42501" ? { kind: "forbidden" } : { kind: "error" });
const rec = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

/** The signed-in person's own staff roles (they may always read their own rows). */
export const getMyRoles = cache(async (userId: string): Promise<string[]> => {
  const { data, error } = await (await createClient()).from("user_roles").select("role").eq("user_id", userId);
  return error ? [] : ((data as Row[] | null) ?? []).map((r) => String(r.role));
});
export const isAdminRole = (roles: string[]) => roles.includes("admin") || roles.includes("super_admin");

/** `has` says which queues the database returned: it only includes a queue for a permission the person holds, so this is also the cheapest way to know which modules a person may use. */
export type WorkQueue = { applications: number; requests: number; listings: number; providers: number; has: { applications: boolean; requests: boolean; listings: boolean; providers: boolean } };
export const getWorkQueue = cache(async (): Promise<WorkQueue> => {
  const { data, error } = await (await createClient()).rpc("staff_work_queue");
  const q = rec(error ? null : data);
  const n = (v: unknown) => (typeof v === "number" ? v : typeof rec(v).count === "number" ? (rec(v).count as number) : 0);
  return { applications: n(q.applications_waiting), requests: n(q.requests_open), listings: n(q.listings_waiting), providers: n(q.providers_unverified), has: { applications: "applications_waiting" in q, requests: "requests_open" in q, listings: "listings_waiting" in q, providers: "providers_unverified" in q } };
});

export type StaffRequest = { id: string; reference: string; type: string; subject: string; status: string; stage: string | null; requester: string | null; createdAt: string };
export const listServiceRequests = cache(async (): Promise<StaffList<StaffRequest>> => {
  const { data, error } = await (await createClient()).rpc("staff_list_service_requests", { p_limit: 100, p_offset: 0 });
  if (error) return failed(error.code);
  return { kind: "allowed", rows: ((data as Row[] | null) ?? []).flatMap((x) => (typeof x.id === "string" && typeof x.status === "string"
    ? [{ id: x.id, reference: s(x.reference) ?? "", type: s(x.service_type) ?? "", subject: s(x.subject) ?? "", status: x.status, stage: s(x.stage), requester: s(x.requester_name), createdAt: s(x.created_at) ?? "" }] : [])) };
});

export type StaffDocument = { id: string; code: string | null; titleSw: string; titleEn: string; category: string | null; version: string; format: string; size: number; path: string };
/** Published documents only: there is no function that lists drafts (documented dependency). */
export const listDocuments = cache(async (): Promise<StaffList<StaffDocument>> => {
  const { data, error } = await (await createClient()).rpc("get_published_documents", { p_limit: 60, p_offset: 0 });
  if (error) return failed(error.code);
  return { kind: "allowed", rows: ((data as Row[] | null) ?? []).flatMap((x) => (typeof x.id === "string"
    ? [{ id: x.id, code: s(x.document_code), titleSw: s(x.title_sw) ?? "", titleEn: s(x.title_en) ?? "", category: s(x.category_key), version: s(x.version_label) ?? "", format: s(x.file_format) ?? "", size: Number(x.size_bytes) || 0, path: s(x.storage_path) ?? "" }] : [])) };
});

async function namesFor(ids: string[]): Promise<Map<string, string>> {
  if (!ids.length) return new Map();
  const { data } = await (await createClient()).from("profiles").select("id, full_name").in("id", ids);
  return new Map(((data as Row[] | null) ?? []).map((r) => [String(r.id), s(r.full_name) ?? ""]));
}

export type AuditEntry = { id: string; actor: string | null; action: string; entity: string; entityId: string | null; details: string; createdAt: string };
/** Read-only. Row Level Security lets only admins read the log; the table cannot be updated or deleted by anyone. */
export const listAudit = cache(async (limit: number): Promise<StaffList<AuditEntry>> => {
  const { data, error } = await (await createClient()).from("audit_log").select("id, actor_id, action, entity_type, entity_id, details, created_at").order("created_at", { ascending: false }).limit(limit);
  if (error) return failed(error.code);
  const rows = (data as Row[] | null) ?? [];
  const names = await namesFor([...new Set(rows.map((r) => s(r.actor_id)).filter((v): v is string => !!v))]);
  return { kind: "allowed", rows: rows.map((r) => ({ id: String(r.id), actor: s(r.actor_id) ? names.get(String(r.actor_id)) || String(r.actor_id).slice(0, 8) : null, action: s(r.action) ?? "", entity: s(r.entity_type) ?? "", entityId: s(r.entity_id), details: Object.entries(rec(r.details)).map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : String(v)}`).join(", "), createdAt: s(r.created_at) ?? "" })) };
});

export type StaffPerson = { userId: string; name: string; roles: string[]; since: string };
export const listStaff = cache(async (): Promise<StaffList<StaffPerson>> => {
  const { data, error } = await (await createClient()).from("user_roles").select("user_id, role, granted_at").order("granted_at", { ascending: true });
  if (error) return failed(error.code);
  const rows = (data as Row[] | null) ?? [];
  const names = await namesFor([...new Set(rows.map((r) => String(r.user_id)))]);
  const people = new Map<string, StaffPerson>();
  for (const r of rows) {
    const id = String(r.user_id);
    const p = people.get(id) ?? { userId: id, name: names.get(id) ?? "", roles: [], since: s(r.granted_at) ?? "" };
    p.roles.push(String(r.role));
    people.set(id, p);
  }
  return { kind: "allowed", rows: [...people.values()] };
});

/** Runs only when a person asks for a report: the database records every report in the audit log. */
export async function getReport(from: string, to: string): Promise<{ kind: "allowed"; value: Record<string, unknown> } | { kind: "forbidden" } | { kind: "error" }> {
  const { data, error } = await (await createClient()).rpc("report_period_summary", { p_from: from, p_to: to });
  if (error) return error.code === "42501" ? { kind: "forbidden" } : { kind: "error" };
  return { kind: "allowed", value: rec(data) };
}

/** Name and phone for the people TDSP has to put in touch. Staff may already read profiles (policy from 0001). */
async function contactsFor(ids: string[]): Promise<Map<string, { name: string; phone: string }>> {
  if (!ids.length) return new Map();
  const { data } = await (await createClient()).from("profiles").select("id, full_name, phone").in("id", ids);
  return new Map(((data as Row[] | null) ?? []).map((r) => [String(r.id), { name: s(r.full_name) ?? "", phone: s(r.phone) ?? "" }]));
}

export type StaffListing = { id: string; listerId: string; phone: string; lister: string; produce: string; quantity: string | null; from: string | null; until: string | null; status: string; note: string | null; createdAt: string };
export const listMarketListings = cache(async (): Promise<StaffList<StaffListing>> => {
  const { data, error } = await (await createClient()).rpc("staff_list_market_listings", { p_limit: 100, p_offset: 0 });
  if (error) return failed(error.code);
  const rows = (data as Row[] | null) ?? [];
  const people = await contactsFor([...new Set(rows.map((r) => String(r.lister_id)))]);
  return { kind: "allowed", rows: rows.map((r) => ({ id: String(r.id), listerId: String(r.lister_id), phone: people.get(String(r.lister_id))?.phone ?? "", lister: people.get(String(r.lister_id))?.name || "-", produce: s(r.produce) ?? "", quantity: s(r.quantity_note), from: s(r.available_from), until: s(r.available_until), status: s(r.status) ?? "", note: s(r.review_note), createdAt: s(r.created_at) ?? "" })) };
});

export type StaffProvider = { id: string; name: string; category: string; descSw: string; descEn: string; region: number | null; district: number | null; phone: string; email: string; contactPublic: boolean; verification: string; publication: string; createdAt: string; isSample: boolean };
export const listProviders = cache(async (): Promise<StaffList<StaffProvider>> => {
  const { data, error } = await (await createClient()).rpc("staff_list_providers", { p_limit: 100, p_offset: 0 });
  if (error) return failed(error.code);
  const num = (v: unknown) => (typeof v === "number" ? v : null);
  return { kind: "allowed", rows: ((data as Row[] | null) ?? []).map((r) => ({ id: String(r.id), name: s(r.name) ?? "", category: s(r.category_key) ?? "", descSw: s(r.description_sw) ?? "", descEn: s(r.description_en) ?? "", region: num(r.region_id), district: num(r.district_id), phone: s(r.contact_phone) ?? "", email: s(r.contact_email) ?? "", contactPublic: r.contact_public === true, verification: s(r.verification_status) ?? "", publication: s(r.publication_status) ?? "", createdAt: s(r.created_at) ?? "", isSample: r.is_sample === true })) };
});

export type ProviderCategory = { key: string; nameSw: string; nameEn: string };
/** null: the list could not be read. [] means TDSP's categories have not been set, so no provider can be saved. */
export const listProviderCategories = cache(async (): Promise<ProviderCategory[] | null> => {
  const { data, error } = await (await createClient()).from("provider_categories").select("key, name_sw, name_en").order("sort");
  return error ? null : ((data as Row[] | null) ?? []).map((r) => ({ key: String(r.key), nameSw: s(r.name_sw) ?? "", nameEn: s(r.name_en) ?? "" }));
});

export type StaffNeed = { id: string; buyerId: string; buyer: string; phone: string; product: string; quantity: string | null; neededBy: string | null; status: string; createdAt: string };
export const listBuyerRequirements = cache(async (): Promise<StaffList<StaffNeed>> => {
  const { data, error } = await (await createClient()).rpc("staff_list_buyer_requirements", { p_limit: 100, p_offset: 0 });
  if (error) return failed(error.code);
  const rows = (data as Row[] | null) ?? [];
  const people = await contactsFor([...new Set(rows.map((r) => String(r.buyer_id)))]);
  return { kind: "allowed", rows: rows.map((r) => ({ id: String(r.id), buyerId: String(r.buyer_id), buyer: people.get(String(r.buyer_id))?.name || "-", phone: people.get(String(r.buyer_id))?.phone ?? "", product: s(r.product) ?? "", quantity: s(r.quantity_note), neededBy: s(r.needed_by), status: s(r.status) ?? "", createdAt: s(r.created_at) ?? "" })) };
});


export type MonitoringSummary = {
  checkedAt: string; pendingRegistrations: number; joiningReceiptsWaiting: number; packagePaymentsWaiting: number; rejectedPayments7d: number;
  membersTotal: number; membersWithPackage: number; membersInGrace: number; membersBasicAccess: number; adminActions7d: number;
  recentActions: { at: string; action: string; entity: string }[];
};
/** Admin only (the database function refuses everyone else). "unavailable" also covers a database where migration 0025 is not applied. */
export const getMonitoringSummary = cache(async (): Promise<{ kind: "ok"; data: MonitoringSummary } | { kind: "forbidden" } | { kind: "unavailable" }> => {
  const { data, error } = await (await createClient()).rpc("admin_monitoring_summary" as never);
  if (error) return error.code === "42501" ? { kind: "forbidden" } : { kind: "unavailable" };
  const r = data as Record<string, unknown>;
  const n = (k: string) => (typeof r[k] === "number" ? (r[k] as number) : 0);
  const acts = Array.isArray(r.recent_actions) ? (r.recent_actions as Record<string, unknown>[]) : [];
  return { kind: "ok", data: {
    checkedAt: String(r.checked_at ?? ""), pendingRegistrations: n("pending_registrations"), joiningReceiptsWaiting: n("joining_receipts_waiting"),
    packagePaymentsWaiting: n("package_payments_waiting"), rejectedPayments7d: n("rejected_payments_7d"), membersTotal: n("members_total"),
    membersWithPackage: n("members_with_package"), membersInGrace: n("members_in_grace"), membersBasicAccess: n("members_basic_access"),
    adminActions7d: n("admin_actions_7d"), recentActions: acts.map((a) => ({ at: String(a.at ?? ""), action: String(a.action ?? ""), entity: String(a.entity ?? "") })),
  } };
});

/** Project funding (migration 0027): one row per project, verified and pending money kept apart. The database checks funding.manage or funding.verify. */
export type FundingProject = { id: string; slug: string; titleSw: string; titleEn: string; publication: string; target: number | null; deadline: string | null; state: "active" | "paused" | "closed"; verified: number; pending: number; remaining: number | null; percent: number | null; verifiedCount: number; pendingCount: number };
export const listFundingProjects = cache(async (): Promise<StaffList<FundingProject>> => {
  const { data, error } = await (await createClient()).rpc("staff_project_funding_overview");
  if (error) return failed<FundingProject>(error.code);
  return { kind: "allowed", rows: (data ?? []).map((x) => ({ id: x.project_id, slug: x.slug, titleSw: x.title_sw, titleEn: x.title_en, publication: x.publication_status, target: x.target_tzs, deadline: x.funding_deadline, state: x.funding_state as FundingProject["state"], verified: x.verified_tzs, pending: x.pending_tzs, remaining: x.remaining_tzs, percent: x.percent, verifiedCount: x.verified_count, pendingCount: x.pending_count })) };
});

/** Recorded payments, newest first. The donor name is staff-only data; row security lets only funding permission holders read these tables. */
export type FundingPayment = { id: string; projectId: string; donor: string; amount: number; channel: string; reference: string | null; receivedOn: string; status: "pending_verification" | "verified" | "rejected" | "reversed"; recordedBy: string; note: string | null };
export const listFundingPayments = cache(async (): Promise<StaffList<FundingPayment>> => {
  const { data, error } = await (await createClient()).from("project_contribution_payments")
    .select("id, amount_tzs, payment_channel, payment_reference, received_on, verification_status, recorded_by, verification_note, project_contributions(project_id, donor_display_name)")
    .order("created_at", { ascending: false }).limit(200);
  if (error) return failed<FundingPayment>(error.code);
  const rows = (data ?? []).flatMap((x): FundingPayment[] => {
    const c = Array.isArray(x.project_contributions) ? x.project_contributions[0] : x.project_contributions;
    return c ? [{ id: x.id, projectId: c.project_id, donor: c.donor_display_name, amount: x.amount_tzs, channel: x.payment_channel, reference: x.payment_reference, receivedOn: x.received_on, status: x.verification_status, recordedBy: x.recorded_by, note: x.verification_note }] : [];
  });
  return { kind: "allowed", rows };
});

/** "How the funds were used" (migration 0028): the lines and, per project, whether it is completed and whether the statement is public. Row security limits the lines to funding permission holders. */
export type FundUseLine = { id: string; projectId: string; descSw: string; descEn: string; amount: number; order: number; createdBy: string };
export type FundUseProject = { completed: boolean; publishedAt: string | null };
export type FundUseData = { lines: FundUseLine[]; projects: Record<string, FundUseProject> };
export const listFundUseData = cache(async (): Promise<StaffList<FundUseData>> => {
  const db = await createClient();
  const [lines, projects] = await Promise.all([
    db.from("project_fund_uses").select("id, project_id, description_sw, description_en, amount_tzs, sort_order, created_by").order("sort_order").order("created_at"),
    db.from("projects").select("id, status, fund_use_published_at"),
  ]);
  if (lines.error) return failed<FundUseData>(lines.error.code);
  if (projects.error) return failed<FundUseData>(projects.error.code);
  return {
    kind: "allowed",
    rows: [{
      lines: (lines.data ?? []).map((x) => ({ id: x.id, projectId: x.project_id, descSw: x.description_sw, descEn: x.description_en, amount: x.amount_tzs, order: x.sort_order, createdBy: x.created_by })),
      projects: Object.fromEntries((projects.data ?? []).map((p) => [p.id, { completed: p.status === "completed", publishedAt: p.fund_use_published_at }])),
    }],
  };
});

/** A membership payment (joining fee or package) as the Payments page shows it. */
export type StaffPayment = { id: string; applicationId: string | null; name: string; memberNumber: string | null; reference: string; amount: number; joining: number; plan: "yearly" | "monthly" | null; category: string | null; paidOn: string; status: "submitted" | "verified" | "rejected"; rejectReason: string | null; verifiedBy: string | null; verifiedAt: string | null; createdAt: string };
const toPayment = (x: Row): StaffPayment[] => typeof x.id === "string" && (x.status === "submitted" || x.status === "verified" || x.status === "rejected")
  ? [{ id: x.id, applicationId: s(x.application_id), name: s(x.full_name) ?? "", memberNumber: s(x.member_number), reference: s(x.transaction_ref) ?? "", amount: Number(x.amount_tzs) || 0, joining: Number(x.joining_tzs) || 0, plan: x.plan === "yearly" || x.plan === "monthly" ? x.plan : null, category: s(x.category), paidOn: s(x.paid_on) ?? "", status: x.status, rejectReason: s(x.reject_reason), verifiedBy: s(x.verified_by_name), verifiedAt: s(x.verified_at), createdAt: s(x.created_at) ?? "" }]
  : [];
/**
 * Every membership payment with its status (migration 0030, DRAFT). Until that function is installed, only the receipts still
 * waiting (staff_pending_payments, which exists) are listed and `history` is false so the page can say history is not available yet.
 */
export const listMembershipPayments = cache(async (): Promise<{ kind: "allowed"; rows: StaffPayment[]; history: boolean } | { kind: "forbidden" } | { kind: "error" }> => {
  const supabase = await createClient();
  const all = await supabase.rpc("staff_list_membership_payments" as never, { p_limit: 500 } as never);
  if (!all.error) return { kind: "allowed", history: true, rows: ((all.data as Row[] | null) ?? []).flatMap(toPayment) };
  if (all.error.code === "42501") return { kind: "forbidden" };
  if (!["PGRST202", "42883"].includes(all.error.code ?? "")) return { kind: "error" };
  const waiting = await supabase.rpc("staff_pending_payments");
  if (waiting.error) return waiting.error.code === "42501" ? { kind: "forbidden" } : { kind: "error" };
  return { kind: "allowed", history: false, rows: ((waiting.data as Row[] | null) ?? []).flatMap((x) => toPayment({ ...x, status: "submitted" })) };
});

/** Counts of farmers and groups for one region and district (migration 0031, DRAFT). Counts only: the tables hold no names or contacts. */
export type FarmerGroupRow = { regionId: number | null; districtId: number | null; region: string | null; district: string | null; farmersActive: number; farmersInactive: number; farmersSample: number; groupsActive: number; groupsInactive: number; groupsSample: number };
export const getFarmerGroupSummary = cache(async (): Promise<{ kind: "ok"; rows: FarmerGroupRow[] } | { kind: "forbidden" } | { kind: "missing" } | { kind: "error" }> => {
  const { data, error } = await (await createClient()).rpc("staff_farmer_group_summary" as never);
  if (error) return error.code === "42501" ? { kind: "forbidden" } : ["PGRST202", "42883"].includes(error.code ?? "") ? { kind: "missing" } : { kind: "error" };
  const n = (v: unknown) => (typeof v === "number" ? v : Number(v) || 0);
  return { kind: "ok", rows: ((data as Row[] | null) ?? []).map((x) => ({ regionId: x.region_id === null ? null : n(x.region_id), districtId: x.district_id === null ? null : n(x.district_id), region: s(x.region), district: s(x.district), farmersActive: n(x.farmers_active), farmersInactive: n(x.farmers_inactive), farmersSample: n(x.farmers_sample), groupsActive: n(x.groups_active), groupsInactive: n(x.groups_inactive), groupsSample: n(x.groups_sample) })) };
});

/** Regions and districts from the reference tables, for the farmer form. */
export async function listPlaces() {
  const supabase = await createClient();
  const [r, x] = await Promise.all([supabase.from("ref_regions").select("id, name").order("name"), supabase.from("ref_districts").select("id, region_id, name").order("name")]);
  return {
    regions: ((r.data as Row[] | null) ?? []).map((v) => ({ id: Number(v.id), name: String(v.name) })),
    districts: ((x.data as Row[] | null) ?? []).map((v) => ({ id: Number(v.id), regionId: Number(v.region_id), name: String(v.name) })),
  };
}

/** A document of any status for the staff list (migration 0032, DRAFT). */
export type StaffDocumentRow = StaffDocument & { status: "draft" | "published" | "archived"; descSw: string; descEn: string; createdBy: string | null; updatedAt: string };
/** All documents, drafts and unpublished too. Until 0032 is installed only published ones can be read, and `drafts` is false so the page says so. */
export const listAllDocuments = cache(async (): Promise<{ kind: "allowed"; rows: StaffDocumentRow[]; drafts: boolean } | { kind: "forbidden" } | { kind: "error" }> => {
  const supabase = await createClient();
  const all = await supabase.rpc("staff_list_documents" as never);
  if (!all.error) {
    return { kind: "allowed", drafts: true, rows: ((all.data as Row[] | null) ?? []).flatMap((x): StaffDocumentRow[] => typeof x.id === "string" && (x.status === "draft" || x.status === "published" || x.status === "archived")
      ? [{ id: x.id, code: s(x.document_code), titleSw: s(x.title_sw) ?? "", titleEn: s(x.title_en) ?? "", category: s(x.category_key), version: s(x.version_label) ?? "", format: s(x.file_format) ?? "", size: Number(x.size_bytes) || 0, path: s(x.storage_path) ?? "", status: x.status, descSw: s(x.description_sw) ?? "", descEn: s(x.description_en) ?? "", createdBy: s(x.created_by_name), updatedAt: s(x.updated_at) ?? "" }] : []) };
  }
  if (all.error.code === "42501") return { kind: "forbidden" };
  if (!["PGRST202", "42883"].includes(all.error.code ?? "")) return { kind: "error" };
  const published = await listDocuments();
  if (published.kind !== "allowed") return published.kind === "forbidden" ? { kind: "forbidden" } : { kind: "error" };
  return { kind: "allowed", drafts: false, rows: published.rows.map((r) => ({ ...r, status: "published" as const, descSw: "", descEn: "", createdBy: null, updatedAt: "" })) };
});
export type DocumentCategory = { key: string; nameSw: string; nameEn: string };
export const listDocumentCategories = cache(async (): Promise<DocumentCategory[]> => {
  const { data } = await (await createClient()).from("document_categories").select("key, name_sw, name_en").eq("active", true).order("sort");
  return ((data as Row[] | null) ?? []).map((r) => ({ key: String(r.key), nameSw: s(r.name_sw) ?? "", nameEn: s(r.name_en) ?? "" }));
});

/**
 * Menu probes. There is no "my permissions" function, so a module the work queue does not reveal is tested with the cheapest call
 * that checks its permission first. These only decide whether a link is shown; the database still enforces every permission.
 * Reports: report_period_summary needs reports.export. Documents: staff_set_document_status checks documents.manage BEFORE it
 * validates anything, so an impossible status is refused with 42501 (no permission) or 22023 (permission held, nothing changed or logged).
 */
export const canViewReports = cache(async (): Promise<boolean> => {
  const today = new Date().toISOString().slice(0, 10);
  const { error } = await (await createClient()).rpc("report_period_summary", { p_from: today, p_to: today });
  return !error;
});
/** The same probe for projects: an impossible status is refused before anything is written (42501 without projects.manage). */
export const canManageProjects = cache(async (): Promise<boolean> => {
  const { error } = await (await createClient()).rpc("staff_save_project" as never, { p_id: null, p_data: { status: "probe" } } as never);
  return !!error && error.code === "22023";
});
/** Projects for someone who holds a projects permission but no funding permission (migration 0034). */
export async function listManagedProjects(): Promise<StaffList<Pick<FundingProject, "id" | "titleSw" | "titleEn" | "publication" | "state" | "target" | "verified" | "percent">>> {
  const { data, error } = await (await createClient()).rpc("staff_project_management_overview" as never);
  if (error) return failed(error.code);
  return { kind: "allowed", rows: ((data ?? []) as Row[]).map((r) => {
    const target = r.funding_target_tzs === null ? null : Number(r.funding_target_tzs);
    const verified = Number(r.funding_verified_tzs);
    return { id: String(r.id), titleSw: String(r.title_sw), titleEn: String(r.title_en), publication: String(r.publication_status), state: r.funding_state as FundingProject["state"], target, verified, percent: target ? Math.min(100, Math.floor((verified * 100) / target)) : null };
  }) };
}
export const canManageDocuments = cache(async (): Promise<boolean> => {
  const { error } = await (await createClient()).rpc("staff_set_document_status", { p_id: "00000000-0000-0000-0000-000000000000", p_status: "probe" });
  return !!error && error.code !== "42501";
});


/** One vacancy as staff see it: both languages, every status. The database (migration 0033) refuses anyone without a jobs permission. */
export type StaffVacancy = {
  id: string; category: string; type: string; level: string; region: string; employer: string; openings: number; salary: string; skills: string;
  titleSw: string; titleEn: string; summarySw: string; summaryEn: string; dutiesSw: string; dutiesEn: string; requirementsSw: string; requirementsEn: string;
  employerInfoSw: string; employerInfoEn: string; instructionsSw: string; instructionsEn: string; applyUrl: string;
  closesOn: string; status: "draft" | "published" | "closed" | "archived"; publishedAt: string; createdAt: string; createdBy: string;
};
export const listJobVacancies = cache(async (): Promise<StaffList<StaffVacancy>> => {
  const { data, error } = await (await createClient()).rpc("staff_list_job_vacancies" as never);
  if (error) return failed(error.code);
  const text = (v: unknown) => (typeof v === "string" ? v : "");
  return { kind: "allowed", rows: (Array.isArray(data) ? (data as Row[]) : []).map((r) => ({
    id: text(r.id), category: text(r.category), type: text(r.job_type), level: text(r.level), region: text(r.region), employer: text(r.employer_name),
    openings: typeof r.openings === "number" ? r.openings : 1, salary: text(r.salary), skills: text(r.skills),
    titleSw: text(r.title_sw), titleEn: text(r.title_en), summarySw: text(r.summary_sw), summaryEn: text(r.summary_en),
    dutiesSw: text(r.duties_sw), dutiesEn: text(r.duties_en), requirementsSw: text(r.requirements_sw), requirementsEn: text(r.requirements_en),
    employerInfoSw: text(r.employer_info_sw), employerInfoEn: text(r.employer_info_en), instructionsSw: text(r.instructions_sw), instructionsEn: text(r.instructions_en),
    applyUrl: text(r.apply_url), closesOn: text(r.closes_on).slice(0, 10), status: text(r.status) as StaffVacancy["status"],
    publishedAt: text(r.published_at), createdAt: text(r.created_at), createdBy: text(r.created_by_name),
  })) };
});
