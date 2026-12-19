import "server-only";
import { createClient } from "@/lib/supabase/server";

type Row = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v : null);
const rec = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

import { PAGE_SIZES } from "./activity-shared";
export { PAGE_SIZES };
export const TZ = "Africa/Dar_es_Salaam";

/** Groups of recorded actions ("domain.verb"). Only the groups that really have entries are offered in the filter. */
export const CATEGORIES = [
  { key: "membership", prefixes: ["membership."] },
  { key: "permissions", prefixes: ["permission.", "role."] },
  { key: "agents", prefixes: ["agent."] },
  { key: "private", prefixes: ["applicant_private.", "applicant_id_document."] },
  { key: "account", prefixes: ["email.", "auth.", "login."] },
  { key: "payments", prefixes: ["payment.", "membership_payment."] },
  { key: "funding", prefixes: ["funding.", "project_fund"] },
  { key: "projects", prefixes: ["project."] },
  { key: "jobs", prefixes: ["job_"] },
  { key: "market", prefixes: ["market_listing", "buyer_requirement", "provider."] },
  { key: "documents", prefixes: ["document."] },
] as const;
export type CategoryKey = (typeof CATEGORIES)[number]["key"] | "other";
const SECURITY = ["permission.", "role.", "email.", "applicant_private.", "applicant_id_document.", "auth.", "login."];
const FAILED = ["denied", "failed", "refused"];

export const categoryOf = (action: string): CategoryKey => CATEGORIES.find((c) => c.prefixes.some((p) => action.startsWith(p)))?.key ?? "other";
export const isSecurity = (action: string) => SECURITY.some((p) => action.startsWith(p));
/** The log is written only when an action completes, so an entry is "recorded". Only entries whose name says so are failed or denied. */
export const statusOf = (action: string): "recorded" | "failed" => (FAILED.some((w) => action.includes(w)) ? "failed" : "recorded");

export type ActivityQuery = { q: string; category: string; user: string; status: string; from: string; to: string; page: number; size: number; sort: "date" | "activity" | "record"; dir: "asc" | "desc" };
export type Activity = {
  id: string; at: string; actorId: string | null; actor: string | null; role: string | null; action: string; category: CategoryKey; entity: string; entityId: string | null;
  status: "recorded" | "failed"; country: string | null; countryName: string | null; city: string | null; region: string | null; device: string | null; os: string | null; browser: string | null; ip: string | null;
  details: { key: string; value: string }[];
};
export type ActivitySummary = { total: number; today: number; usersToday: number; security: number; failed: number };
export type ActivityPage = { rows: Activity[]; total: number; categories: CategoryKey[]; users: { id: string; name: string }[] };
type Result<T> = { kind: "ok"; value: T } | { kind: "forbidden" } | { kind: "error" };

const clean = (v: string) => v.replace(/[,()%*\\]/g, " ").trim().slice(0, 80);
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);
const isUuid = (v: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
/** Dar es Salaam has no daylight saving: its day starts at 00:00 +03:00. */
const dayStart = (d: string) => `${d}T00:00:00+03:00`;
const dayEnd = (d: string) => { const n = new Date(`${d}T00:00:00Z`); n.setUTCDate(n.getUTCDate() + 1); return `${n.toISOString().slice(0, 10)}T00:00:00+03:00`; };
export const todayEat = () => new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10);

async function names(ids: string[]) {
  if (!ids.length) return new Map<string, string>();
  const { data } = await (await createClient()).from("profiles").select("id, full_name").in("id", ids);
  return new Map(((data as Row[] | null) ?? []).map((r) => [String(r.id), str(r.full_name) ?? ""]));
}
async function roles(ids: string[]) {
  const out = new Map<string, string>();
  if (!ids.length) return out;
  const { data } = await (await createClient()).from("user_roles").select("user_id, role").in("user_id", ids);
  const rank = ["super_admin", "admin", "staff", "agent"];
  for (const r of (data as Row[] | null) ?? []) {
    const id = String(r.user_id), role = String(r.role), cur = out.get(id);
    if (!cur || rank.indexOf(role) < rank.indexOf(cur)) out.set(id, role);
  }
  return out;
}

/** Request details are shown only when the entry itself carries them (details.country, .city, ...). Older entries never did, so nothing is invented. */
function toActivity(r: Row, nm: Map<string, string>, rl: Map<string, string>, withIp: boolean): Activity {
  const d = rec(r.details), action = str(r.action) ?? "", actorId = str(r.actor_id);
  const meta = rec(d.client ?? d);
  const code = str(meta.country)?.toUpperCase() ?? null;
  const SAFE_HIDE = new Set(["country", "country_name", "city", "region", "device", "os", "browser", "ip", "client"]);
  return {
    id: String(r.id), at: str(r.created_at) ?? "", actorId, actor: actorId ? nm.get(actorId) || actorId.slice(0, 8) : null, role: actorId ? rl.get(actorId) ?? null : null,
    action, category: categoryOf(action), entity: str(r.entity_type) ?? "", entityId: str(r.entity_id), status: statusOf(action),
    country: code && /^[A-Z]{2}$/.test(code) ? code : null, countryName: str(meta.country_name), city: str(meta.city), region: str(meta.region),
    device: str(meta.device), os: str(meta.os), browser: str(meta.browser), ip: withIp ? str(meta.ip) : null,
    details: Object.entries(d).filter(([k]) => !SAFE_HIDE.has(k) && !/(token|secret|password|key)/i.test(k)).map(([key, v]) => ({ key, value: typeof v === "object" ? JSON.stringify(v) : String(v) })),
  };
}

/** One page of the activity log, filtered, searched and sorted by the database (never more than 100 rows). Row Level Security lets only admins read it. */
export async function listActivityPage(q: ActivityQuery): Promise<Result<ActivityPage>> {
  const supabase = await createClient();
  let query = supabase.from("audit_log").select("id, actor_id, action, entity_type, entity_id, details, created_at", { count: "exact" });
  const cat = CATEGORIES.find((c) => c.key === q.category);
  if (cat) query = query.or(cat.prefixes.map((p) => `action.like.${p}%`).join(","));
  else if (q.category === "other") for (const c of CATEGORIES) for (const p of c.prefixes) query = query.not("action", "like", `${p}%`);
  if (isUuid(q.user)) query = query.eq("actor_id", q.user);
  if (q.status === "failed") query = query.or(FAILED.map((w) => `action.ilike.%${w}%`).join(","));
  if (q.status === "recorded") for (const w of FAILED) query = query.not("action", "ilike", `%${w}%`);
  if (isDate(q.from)) query = query.gte("created_at", dayStart(q.from));
  if (isDate(q.to)) query = query.lt("created_at", dayEnd(q.to));
  const term = clean(q.q);
  if (term) {
    const { data: people } = await supabase.from("profiles").select("id").ilike("full_name", `%${term}%`).limit(50);
    const ids = ((people as Row[] | null) ?? []).map((p) => String(p.id));
    const parts = [`action.ilike.%${term}%`, `entity_type.ilike.%${term}%`];
    if (isUuid(term)) parts.push(`entity_id.eq.${term}`, `actor_id.eq.${term}`);
    if (ids.length) parts.push(`actor_id.in.(${ids.join(",")})`);
    query = query.or(parts.join(","));
  }
  const col = q.sort === "activity" ? "action" : q.sort === "record" ? "entity_type" : "created_at";
  const size = (PAGE_SIZES as readonly number[]).includes(q.size) ? q.size : 10;
  const page = Math.max(1, q.page);
  const { data, error, count } = await query.order(col, { ascending: q.dir === "asc" }).order("id", { ascending: false }).range((page - 1) * size, page * size - 1);
  if (error) return error.code === "42501" ? { kind: "forbidden" } : { kind: "error" };
  const rows = (data as Row[] | null) ?? [];
  const actorIds = [...new Set(rows.map((r) => str(r.actor_id)).filter((v): v is string => !!v))];
  // Filter choices come from a bounded look at the newest entries.
  const { data: recent } = await supabase.from("audit_log").select("actor_id, action").order("created_at", { ascending: false }).limit(2000);
  const recentRows = (recent as Row[] | null) ?? [];
  const userIds = [...new Set(recentRows.map((r) => str(r.actor_id)).filter((v): v is string => !!v))];
  const [nm, rl] = await Promise.all([names([...new Set([...actorIds, ...userIds])]), roles(actorIds)]);
  const categories = [...new Set(recentRows.map((r) => categoryOf(str(r.action) ?? "")))];
  return {
    kind: "ok",
    value: {
      rows: rows.map((r) => toActivity(r, nm, rl, true)), total: count ?? 0, categories,
      users: userIds.map((id) => ({ id, name: nm.get(id) || id.slice(0, 8) })).sort((a, b) => a.name.localeCompare(b.name)),
    },
  };
}

/** Counts for the five cards. Every figure is a database count; a failed count is null (shown as unavailable), never zero. */
export async function getActivitySummary(): Promise<Result<{ [K in keyof ActivitySummary]: number | null }>> {
  const supabase = await createClient();
  const today = dayStart(todayEat());
  const count = async (f: (q: ReturnType<ReturnType<typeof base>["select"]>) => unknown) => {
    const r = (await f(base(supabase).select("id", { count: "exact", head: true }))) as { count: number | null; error: { code?: string } | null };
    return r.error ? { n: null, code: r.error.code } : { n: r.count ?? 0, code: undefined };
  };
  const [total, todayN, security, failed, users] = await Promise.all([
    count((q) => q),
    count((q) => q.gte("created_at", today)),
    count((q) => q.or(SECURITY.map((p) => `action.like.${p}%`).join(","))),
    count((q) => q.or(FAILED.map((w) => `action.ilike.%${w}%`).join(","))),
    supabase.from("audit_log").select("actor_id").gte("created_at", today).not("actor_id", "is", null).limit(5000),
  ]);
  if ([total, todayN].some((c) => c.code === "42501")) return { kind: "forbidden" };
  if (total.n === null) return { kind: "error" };
  const usersToday = users.error ? null : new Set(((users.data as Row[] | null) ?? []).map((r) => String(r.actor_id))).size;
  return { kind: "ok", value: { total: total.n, today: todayN.n, usersToday, security: security.n, failed: failed.n } };
}
const base = (c: Awaited<ReturnType<typeof createClient>>) => c.from("audit_log");
