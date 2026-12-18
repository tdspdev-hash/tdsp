// Local stand-in for Supabase Auth and REST, for member-portal tests. Synthetic data only.
// It does NOT implement Row Level Security: it lets the tests check what the app asks for.
import http from "node:http";

const USERS = {
  "member@example.com": { id: "00000000-0000-4000-8000-000000000001", name: "Mwanachama Wa Majaribio", member: true, category: "hai" },
  "photoflaky@example.com": { id: "00000000-0000-4000-8000-00000000000c", name: "Picha Mara Moja", photoFlaky: true },
  "keptfiles@example.com": { id: "00000000-0000-4000-8000-00000000000d", name: "Faili Zimehifadhiwa", seedDobId: true, seedFiles: true },
  "photofail@example.com": { id: "00000000-0000-4000-8000-00000000000a", name: "Picha Inashindwa", photoFail: true },
  "tdspdev+kawaida@gmail.com": { number: "TDSP/0001/2026", approved: "2026-11-20T09:00:00Z", id: "00000000-0000-4000-8000-0000000000c1", name: "Test Kawaida", profile: { full_name: "Test Kawaida", phone: "+255700000001", region: "Dar es Salaam", district: "Temeke", ward: "Mbagala", village: "Kilungule", occupation: "Mkulima", participation_areas: ["agriculture"] }, member: true, category: "kawaida" },
  "tdspdev+hai@gmail.com": { number: "TDSP/0002/2026", approved: "2026-11-21T09:00:00Z", id: "00000000-0000-4000-8000-0000000000c2", name: "Test Hai", profile: { full_name: "Test Hai", phone: "+255700000002", region: "Dar es Salaam", district: "Temeke", ward: "Mbagala", village: "Kilungule", occupation: "Mjasiriamali", participation_areas: ["business"] }, member: true, category: "hai" },
  "tdspdev+premium@gmail.com": { number: "TDSP/0003/2026", approved: "2026-11-22T09:00:00Z", id: "00000000-0000-4000-8000-0000000000c3", name: "Test Premium", profile: { full_name: "Test Premium", phone: "+255700000003", region: "Dar es Salaam", district: "Temeke", ward: "Mbagala", village: "Kilungule", occupation: "Mkulima", participation_areas: ["agriculture"] }, member: true, category: "premium" },
  "bizedit-phone@example.com": { id: "00000000-0000-4000-8000-0000000000f4", name: "Biashara Hariri A", member: true, category: "hai" },
  "bizedit-tablet@example.com": { id: "00000000-0000-4000-8000-0000000000f5", name: "Biashara Hariri B", member: true, category: "hai" },
  "bizedit-desktop@example.com": { id: "00000000-0000-4000-8000-0000000000f6", name: "Biashara Hariri C", member: true, category: "hai" },
  "bizreg@example.com": { id: "00000000-0000-4000-8000-0000000000f1", name: "Biashara Sajili", member: true, category: "kawaida" },
  "bizerror@example.com": { id: "00000000-0000-4000-8000-0000000000f2", name: "Biashara Hitilafu", member: true, category: "kawaida", bizMode: "error" },
  "bizmissing@example.com": { id: "00000000-0000-4000-8000-0000000000f3", name: "Biashara Hazipo", member: true, category: "kawaida", bizMode: "missing" },
  "reqsubmit@example.com": { id: "00000000-0000-4000-8000-0000000000e3", name: "Maombi Tuma", member: true, category: "kawaida" },
  "reqerror@example.com": { id: "00000000-0000-4000-8000-0000000000e1", name: "Maombi Hitilafu", member: true, category: "kawaida", reqMode: "error" },
  "reqmissing@example.com": { id: "00000000-0000-4000-8000-0000000000e2", name: "Maombi Hayapo", member: true, category: "kawaida", reqMode: "missing" },
  "notiferr@example.com": { id: "00000000-0000-4000-8000-0000000000d1", name: "Arifa Hitilafu", member: true, category: "kawaida", notifMode: "error" },
  "notifslow@example.com": { id: "00000000-0000-4000-8000-0000000000d2", name: "Arifa Polepole", member: true, category: "kawaida", notifMode: "slow" },
  "notifnone@example.com": { id: "00000000-0000-4000-8000-0000000000d3", name: "Arifa Hazipo", member: true, category: "kawaida", notifMode: "missing" },
  "notifmark@example.com": { id: "00000000-0000-4000-8000-0000000000d5", name: "Arifa Weka Moja", member: true, category: "kawaida" },
  "notifall@example.com": { id: "00000000-0000-4000-8000-0000000000d6", name: "Arifa Weka Zote", member: true, category: "kawaida" },
  "notifmany@example.com": { id: "00000000-0000-4000-8000-0000000000d4", name: "Arifa Nyingi", member: true, category: "kawaida" },
  "expired@example.com": { id: "00000000-0000-4000-8000-0000000000c4", name: "Muda Umeisha", member: true, category: "hai" },
  "suspended@example.com": { id: "00000000-0000-4000-8000-0000000000c5", name: "Amesimamishwa", member: true, category: "hai" },
  // Registered members with no active package (migration 0023): the limited dashboard.
  "free@example.com": { id: "00000000-0000-4000-8000-0000000000f1", name: "Mwanachama Wa Msingi", free: true },
  // Package ended yesterday: inside the 3-day grace, benefits still on, renewal offered.
  "grace@example.com": { id: "00000000-0000-4000-8000-0000000000f4", name: "Neema Siku Tatu", member: true, category: "hai" },
  "lapsed@example.com": { id: "00000000-0000-4000-8000-0000000000f2", name: "Kifurushi Kimeisha", free: true, lapsedPkg: "hai", lapsedUntil: "2026-11-01" },
  "selected@example.com": { id: "00000000-0000-4000-8000-0000000000f3", name: "Amechagua Kifurushi", free: true },
  "minor@example.com": { id: "00000000-0000-4000-8000-00000000000b", name: "Mdogo Wa Majaribio", underAge: true },
  "unverified@example.com": { id: "00000000-0000-4000-8000-0000000000b1", name: "Barua Haijathibitishwa" },
  "applicant@example.com": { id: "00000000-0000-4000-8000-000000000002", name: "Mwombaji Wa Majaribio" },
  "broken@example.com": { id: "00000000-0000-4000-8000-000000000003", name: "Hitilafu Wa Majaribio", broken: true },
  "sparse@example.com": { id: "00000000-0000-4000-8000-000000000004", name: "Pungufu Wa Majaribio", member: true, category: null },
  "newapp@example.com": { id: "00000000-0000-4000-8000-000000000009", name: "Mwombaji Mpya" },
  "pending@example.com": { id: "00000000-0000-4000-8000-000000000005", name: "Anasubiri Wa Majaribio", app: { status: "submitted", note: null } },
  "correction@example.com": { id: "00000000-0000-4000-8000-000000000006", name: "Marekebisho Wa Majaribio", app: { status: "needs_correction", note: "Tafadhali sahihisha kata yako." } },
  "rejected@example.com": { id: "00000000-0000-4000-8000-000000000007", name: "Amekataliwa Wa Majaribio", app: { status: "rejected", note: "Maelezo ya majaribio ya kukataliwa." } },
  "staff@example.com": { id: "00000000-0000-4000-8000-0000000000a1", name: "Mfanyakazi Wa Majaribio", staff: ["applications", "members", "overview", "services", "documents", "reports", "private", "agents", "marketplace", "providers", "funding"], roles: ["admin"] },
  "fundrec@example.com": { id: "00000000-0000-4000-8000-0000000000a9", name: "Mfanyakazi Mrekodi", staff: ["funding"], roles: ["staff"] },
  "fundver@example.com": { id: "00000000-0000-4000-8000-0000000000a8", name: "Mfanyakazi Mthibitishaji", staff: ["funding"], roles: ["staff"] },
  "staffnocat@example.com": { id: "00000000-0000-4000-8000-0000000000a3", name: "Mfanyakazi Bila Aina", staff: ["providers"], roles: ["staff"] },
  "staffapps@example.com": { id: "00000000-0000-4000-8000-0000000000a2", name: "Mfanyakazi Maombi Tu", staff: ["applications"], roles: ["staff"] },
  "agent1@example.com": { id: "00000000-0000-4000-8000-0000000a0001", name: "Wakala Mmoja" },
  "agent2@example.com": { id: "00000000-0000-4000-8000-0000000a0002", name: "Wakala Wawili" },
  "agent3@example.com": { id: "00000000-0000-4000-8000-0000000a0003", name: "Wakala Watatu" },
  "agentfull@example.com": { id: "00000000-0000-4000-8000-0000000a0050", name: "Wakala Aliyejaa" },
  "agentsusp@example.com": { id: "00000000-0000-4000-8000-0000000a0099", name: "Wakala Aliyesimamishwa" },
  "incomplete@example.com": { id: "00000000-0000-4000-8000-000000000008", name: "Pungufu Profaili", rpcError: "profile_incomplete" },
};
// Stand-in for get_my_member_access (migration 0005): what the SERVER would return per user. Not RLS, not the real SQL.
const P = { key: "member.profile", access: "unlimited" };
const ACCESS = {
  "tdspdev+kawaida@gmail.com": { status: "active", category: "kawaida", entitlements: [P, { key: "member.training.general", access: "limited", usage_limit: null, limit_period: null }] },
  "tdspdev+hai@gmail.com": { status: "active", category: "hai", entitlements: [P, { key: "member.training.general", access: "limited", usage_limit: null, limit_period: null }, { key: "member.professional_advice", access: "unlimited" }, { key: "member.resources.basic", access: "unlimited" }] },
  "tdspdev+premium@gmail.com": { status: "active", category: "premium", entitlements: [P, { key: "member.training.general", access: "unlimited" }, { key: "member.professional_advice", access: "unlimited" }, { key: "member.premium_services", access: "unlimited" }, { key: "member.resources.basic", access: "unlimited" }, { key: "member.business_support", access: "unlimited" }] },
  "reqsubmit@example.com": { status: "active", category: "kawaida", entitlements: [P, { key: "member.training.general", access: "limited", usage_limit: null, limit_period: null }] },
  "grace@example.com": { status: "active", category: "hai", package: "hai", billing_cycle: "monthly", valid_until: "2026-12-08", in_grace: true, grace_until: "2026-12-11", entitlements: [P] },
  "expired@example.com": { status: "expired", category: "hai", valid_until: "2026-01-01" },
  "suspended@example.com": { status: "suspended", category: "hai" },
};
const MATRIX = [
  { category: "kawaida", entitlement_key: "member.training.general", access: "limited", usage_limit: null, limit_period: null },
  { category: "hai", entitlement_key: "member.professional_advice", access: "unlimited", usage_limit: null, limit_period: null },
  { category: "premium", entitlement_key: "member.training.general", access: "unlimited", usage_limit: null, limit_period: null },
  { category: "premium", entitlement_key: "member.premium_services", access: "unlimited", usage_limit: null, limit_period: null },
];
// Project funding (0027): synthetic projects. "zz" ids never exist outside tests. Target values are test figures only.
const FUND_BASE = { category: null, cover_image_path: null, created_at: "2026-12-01T00:00:00Z", end_date: null, is_sample: false, location: null, objectives_en: null, objectives_sw: null, period_label: null, project_number: 1, publication_status: "published", published_at: "2026-12-01T00:00:00Z", start_date: null, status: "ongoing", target_group_en: null, target_group_sw: null, updated_at: "2026-12-01T00:00:00Z", funding_deadline: null, funding_state: "active", funding_target_tzs: null, fund_use_published_at: null, fund_use_published_by: null };
const fundSeed = () => [
  { ...FUND_BASE, id: "00000000-0000-4000-8000-00000000f001", slug: "zz-funded-project", title_sw: "Mradi wa Majaribio wa Ufadhili", title_en: "Synthetic Funding Project", summary_sw: "Muhtasari wa majaribio.", summary_en: "Synthetic summary.", description_sw: "Maelezo ya majaribio.", description_en: "Synthetic description.", funding_target_tzs: 1000000, funding_deadline: "2027-03-30" },
  { ...FUND_BASE, id: "00000000-0000-4000-8000-00000000f002", slug: "zz-paused-project", title_sw: "Mradi wa Majaribio Uliosimamishwa", title_en: "Synthetic Paused Project", summary_sw: "Muhtasari wa majaribio.", summary_en: "Synthetic summary.", description_sw: "Maelezo ya majaribio.", description_en: "Synthetic description.", funding_target_tzs: 500000, funding_state: "paused" },
  { ...FUND_BASE, id: "00000000-0000-4000-8000-00000000f003", slug: "zz-no-target-project", title_sw: "Mradi wa Majaribio Bila Lengo", title_en: "Synthetic No-Target Project", summary_sw: "Muhtasari wa majaribio.", summary_en: "Synthetic summary.", description_sw: "Maelezo ya majaribio.", description_en: "Synthetic description." },
  { ...FUND_BASE, id: "00000000-0000-4000-8000-00000000f004", slug: "zz-reached-project", title_sw: "Mradi wa Majaribio Uliofikia Lengo", title_en: "Synthetic Reached Project", summary_sw: "Muhtasari wa majaribio.", summary_en: "Synthetic summary.", description_sw: "Maelezo ya majaribio.", description_en: "Synthetic description.", funding_target_tzs: 200000 },
  { ...FUND_BASE, id: "00000000-0000-4000-8000-00000000f011", slug: "zz-write-1", title_sw: "Mradi wa Majaribio wa Kuandika 1", title_en: "Synthetic Write Project 1", summary_sw: "Muhtasari wa majaribio.", summary_en: "Synthetic summary.", description_sw: "Maelezo ya majaribio.", description_en: "Synthetic description.", funding_target_tzs: 1000000 },
  { ...FUND_BASE, id: "00000000-0000-4000-8000-00000000f012", slug: "zz-write-2", title_sw: "Mradi wa Majaribio wa Kuandika 2", title_en: "Synthetic Write Project 2", summary_sw: "Muhtasari wa majaribio.", summary_en: "Synthetic summary.", description_sw: "Maelezo ya majaribio.", description_en: "Synthetic description.", funding_target_tzs: 1000000 },
  { ...FUND_BASE, id: "00000000-0000-4000-8000-00000000f013", slug: "zz-write-3", title_sw: "Mradi wa Majaribio wa Kuandika 3", title_en: "Synthetic Write Project 3", summary_sw: "Muhtasari wa majaribio.", summary_en: "Synthetic summary.", description_sw: "Maelezo ya majaribio.", description_en: "Synthetic description.", funding_target_tzs: 1000000 },
  { ...FUND_BASE, id: "00000000-0000-4000-8000-00000000f005", slug: "zz-completed-project", title_sw: "Mradi wa Majaribio Uliokamilika", title_en: "Synthetic Completed Project", summary_sw: "Muhtasari wa majaribio.", summary_en: "Synthetic summary.", description_sw: "Maelezo ya majaribio.", description_en: "Synthetic description.", status: "completed", funding_target_tzs: 400000 },
  { ...FUND_BASE, id: "00000000-0000-4000-8000-00000000f021", slug: "zz-use-1", title_sw: "Mradi wa Majaribio wa Matumizi 1", title_en: "Synthetic Use Project 1", summary_sw: "Muhtasari wa majaribio.", summary_en: "Synthetic summary.", description_sw: "Maelezo ya majaribio.", description_en: "Synthetic description.", status: "completed", funding_target_tzs: 1000000 },
  { ...FUND_BASE, id: "00000000-0000-4000-8000-00000000f022", slug: "zz-use-2", title_sw: "Mradi wa Majaribio wa Matumizi 2", title_en: "Synthetic Use Project 2", summary_sw: "Muhtasari wa majaribio.", summary_en: "Synthetic summary.", description_sw: "Maelezo ya majaribio.", description_en: "Synthetic description.", status: "completed", funding_target_tzs: 1000000 },
  { ...FUND_BASE, id: "00000000-0000-4000-8000-00000000f023", slug: "zz-use-3", title_sw: "Mradi wa Majaribio wa Matumizi 3", title_en: "Synthetic Use Project 3", summary_sw: "Muhtasari wa majaribio.", summary_en: "Synthetic summary.", description_sw: "Maelezo ya majaribio.", description_en: "Synthetic description.", status: "completed", funding_target_tzs: 1000000 },
  { ...FUND_BASE, id: "00000000-0000-4000-8000-00000000f006", slug: "zz-statement-project", title_sw: "Mradi wa Majaribio wenye Taarifa", title_en: "Synthetic Statement Project", summary_sw: "Muhtasari wa majaribio.", summary_en: "Synthetic summary.", description_sw: "Maelezo ya majaribio.", description_en: "Synthetic description.", status: "completed", funding_target_tzs: 400000, fund_use_published_at: "2026-12-13T09:00:00Z", fund_use_published_by: "00000000-0000-4000-8000-0000000000a8" },
];
let FUND_PROJECTS = fundSeed();
const fundSeedPayments = () => [
  { id: "pay-a", project_id: "00000000-0000-4000-8000-00000000f001", donor: "Mfadhili Wa Majaribio A", amount_tzs: 250000, payment_channel: "bank", payment_reference: "SYN-REF-1", received_on: "2026-12-10", verification_status: "verified", recorded_by: "00000000-0000-4000-8000-0000000000a9", verification_note: null, created_at: "2026-12-10T10:00:00Z" },
  { id: "pay-b", project_id: "00000000-0000-4000-8000-00000000f001", donor: "Mfadhili Wa Majaribio B", amount_tzs: 100000, payment_channel: "mobile_money", payment_reference: null, received_on: "2026-12-11", verification_status: "pending_verification", recorded_by: "00000000-0000-4000-8000-0000000000a9", verification_note: null, created_at: "2026-12-11T10:00:00Z" },
  { id: "pay-c", project_id: "00000000-0000-4000-8000-00000000f004", donor: "Mfadhili Wa Majaribio C", amount_tzs: 300000, payment_channel: "bank", payment_reference: null, received_on: "2026-12-12", verification_status: "verified", recorded_by: "00000000-0000-4000-8000-0000000000a9", verification_note: null, created_at: "2026-12-12T10:00:00Z" },
  { id: "pay-d", project_id: "00000000-0000-4000-8000-00000000f005", donor: "Mfadhili Wa Majaribio D", amount_tzs: 300000, payment_channel: "bank", payment_reference: null, received_on: "2026-12-12", verification_status: "verified", recorded_by: "00000000-0000-4000-8000-0000000000a9", verification_note: null, created_at: "2026-12-12T11:00:00Z" },
  { id: "pay-u1", project_id: "00000000-0000-4000-8000-00000000f021", donor: "Mfadhili Wa Majaribio U1", amount_tzs: 500000, payment_channel: "bank", payment_reference: null, received_on: "2026-12-12", verification_status: "verified", recorded_by: "00000000-0000-4000-8000-0000000000a9", verification_note: null, created_at: "2026-12-12T12:01:00Z" },
  { id: "pay-u2", project_id: "00000000-0000-4000-8000-00000000f022", donor: "Mfadhili Wa Majaribio U2", amount_tzs: 500000, payment_channel: "bank", payment_reference: null, received_on: "2026-12-12", verification_status: "verified", recorded_by: "00000000-0000-4000-8000-0000000000a9", verification_note: null, created_at: "2026-12-12T12:02:00Z" },
  { id: "pay-u3", project_id: "00000000-0000-4000-8000-00000000f023", donor: "Mfadhili Wa Majaribio U3", amount_tzs: 500000, payment_channel: "bank", payment_reference: null, received_on: "2026-12-12", verification_status: "verified", recorded_by: "00000000-0000-4000-8000-0000000000a9", verification_note: null, created_at: "2026-12-12T12:03:00Z" },
  { id: "pay-s", project_id: "00000000-0000-4000-8000-00000000f006", donor: "Mfadhili Wa Majaribio S", amount_tzs: 300000, payment_channel: "bank", payment_reference: null, received_on: "2026-12-12", verification_status: "verified", recorded_by: "00000000-0000-4000-8000-0000000000a9", verification_note: null, created_at: "2026-12-12T13:00:00Z" },
];
let fundPayments = fundSeedPayments();
const fundUseSeed = () => [
  { id: "use-1", project_id: "00000000-0000-4000-8000-00000000f006", description_sw: "Mbegu bora", description_en: "Better seeds", amount_tzs: 120000, sort_order: 1, created_by: "00000000-0000-4000-8000-0000000000a9" },
  { id: "use-2", project_id: "00000000-0000-4000-8000-00000000f006", description_sw: "Mafunzo kwa wakulima", description_en: "Farmer training", amount_tzs: 100000, sort_order: 2, created_by: "00000000-0000-4000-8000-0000000000a9" },
];
let fundUses = fundUseSeed();
let docsMissing = false; // true: pretend migration 0032 is not applied
let staffDocs = [];
let ledgerMissing = false; // true: pretend migration 0030 is not applied (the Payments page falls back to the waiting queue)
let fundMissing = false; // true: pretend the database has no 0027 yet (the public pages must stay quiet)
function fundingRow(x) {
  if (!x.funding_target_tzs || x.publication_status !== "published") return null;
  const ok = fundPayments.filter((y) => y.project_id === x.id && y.verification_status === "verified");
  const got = ok.reduce((t, y) => t + y.amount_tzs, 0);
  return { project_id: x.id, target_tzs: x.funding_target_tzs, received_tzs: got, remaining_tzs: Math.max(x.funding_target_tzs - got, 0), percent: Math.min(Math.floor((got * 100) / x.funding_target_tzs), 100), contributions: ok.length, funding_status: got >= x.funding_target_tzs ? "funded" : "open", funding_state: x.funding_state, funding_deadline: x.funding_deadline, last_verified_at: ok.length ? "2026-12-12T10:00:00Z" : null };
}
// Mutable state: applications created through the faked submit function. POST /reset clears it.
const created = {};
// Payment receipts (migration 0022): one applicant per viewport project.
const payList = [];
const selection = {};
const FEE = { kawaida: { yearly: 20000, monthly: 2000 }, hai: { yearly: 50000, monthly: 5000 }, premium: { yearly: 100000, monthly: 10000 } };
const JOIN = 10000;
const seedSelection = () => { selection[USERS["selected@example.com"].id] = { category: "hai", plan: "monthly" }; };
const userById = (id) => Object.values(USERS).find((x) => x.id === id);
const isFree = (u) => Boolean(u.free) && !u.pkg;
const isMem = (u) => Boolean(u.pkg) || isFree(u) || Boolean(u.member);
// Applicant private details (stand-in for migration 0003): only flags, never values. POST /reset clears it.
const priv = {};
// Stand-in for migration 0006 (member_notifications). Synthetic rows only. NOT RLS: the stand-in just filters by the caller.
const notifs = {};
// Stand-in for migration 0010 (member-avatars bucket + profiles.avatar_path): object paths per user. NOT RLS.
const STAFF_LISTINGS = [1, 2, 3].map((p) => ({ id: `lst-s${p}`, lister_id: "00000000-0000-4000-8000-0000000000a2", produce: `Zao la ukaguzi ${p}`, quantity_note: null, available_from: null, available_until: null, status: "submitted", review_note: null, created_at: "2026-12-01T09:00:00Z" }));
const STAFF_NEEDS = [1, 2, 3].map((p) => ({ id: `need-s${p}`, buyer_id: "00000000-0000-4000-8000-0000000000a1", product: `Hitaji la mnunuzi ${p}`, quantity_note: null, needed_by: null, status: "open", created_at: "2026-12-01T09:00:00Z" }));
// Already approved, so matching does not depend on the order of the review tests.
const APPROVED_FOR_MATCH = { id: "lst-ok", lister_id: "00000000-0000-4000-8000-0000000000a2", produce: "Zao lililoidhinishwa", quantity_note: null, available_from: null, available_until: null, status: "approved", review_note: null, created_at: "2026-12-01T09:00:00Z" };
const matches = new Set();
const buyerNeeds = {};
const staffProviders = [];
const marketListings = {};
let listingSeq = 0;
const avatarFiles = new Set();
const avatarPath = {};
const seedNotifs = () => {
  for (const k of Object.keys(notifs)) delete notifs[k];
  const mk = (id, category, title, body, link, minsAgo, read) => ({ id, category, title, body, link, created_at: new Date(Date.UTC(2026, 11, 2, 12, 0) - minsAgo * 60000).toISOString(), read_at: read ? "2026-12-02T12:30:00Z" : null });
  notifs[USERS["tdspdev+hai@gmail.com"].id] = [
    mk("00000000-0000-4000-8000-00000000f001", "membership", "Jaribio la Hai: uanachama", "Ujumbe wa majaribio kwa Hai pekee.", "/member/membership", 10, false),
    mk("00000000-0000-4000-8000-00000000f002", "training", "Jaribio la Hai: mafunzo", null, null, 20, false),
    mk("00000000-0000-4000-8000-00000000f003", "general", "Jaribio la Hai: tangazo", "Tangazo la majaribio.", null, 30, true),
  ];
  notifs[USERS["tdspdev+kawaida@gmail.com"].id] = [mk("00000000-0000-4000-8000-00000000f101", "service", "Jaribio la Kawaida pekee", "Hii ni ya Kawaida tu.", null, 5, false)];
  notifs[USERS["notifmark@example.com"].id] = [mk("00000000-0000-4000-8000-00000000f301", "application", "Weka moja A", "Ya kwanza.", null, 2, false), mk("00000000-0000-4000-8000-00000000f302", "service", "Weka moja B", null, null, 4, false)];
  notifs[USERS["notifall@example.com"].id] = [mk("00000000-0000-4000-8000-00000000f401", "market", "Weka zote A", null, null, 2, false), mk("00000000-0000-4000-8000-00000000f402", "membership", "Weka zote B", null, null, 4, false), mk("00000000-0000-4000-8000-00000000f403", "general", "Weka zote C", null, null, 6, false)];
  notifs[USERS["notifmany@example.com"].id] = Array.from({ length: 25 }, (_, i) => mk(`00000000-0000-4000-8000-00000000f2${String(i).padStart(2, "0")}`, "general", `Arifa ya majaribio ${i + 1}`, null, null, i + 1, false));
};
const seedPriv = () => { priv[USERS["minor@example.com"].id] = { dob: true, id: true, photo: true }; };
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const exp = Math.floor(Date.now() / 1000) + 3600;

// Stand-in service requests (synthetic). Keyed by user id; the handler only ever reads the CALLER'S list.
const TYPE_KEY = { membership: "member.resources.basic", project: "member.opportunities.general", financial_linkage: "member.business_support", market: "member.market_links", training: "member.training.general", other: "member.professional_advice" };
const reqs = {};
const mkReq = (uid, n, type, subject, status, stage, day) => ({ id: `00000000-0000-4000-9000-${uid.slice(-6)}${String(n).padStart(6, "0")}`, reference: `SRV/${String(n).padStart(4, "0")}/2026`, service_type: type, subject, description: `Maelezo ya majaribio ${n}`, status, stage, created_at: `2026-11-${day}T09:00:00Z`, updated_at: `2026-11-${day}T09:00:00Z`, closed_at: ["completed", "rejected"].includes(status) ? `2026-11-${day}T12:00:00Z` : null });
const seedReqs = (uid, list) => (reqs[uid] ??= list.map((x, i) => mkReq(uid, i + 1, ...x)));
const tokenFor = (email) => `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: USERS[email].id, email, role: "authenticated", aud: "authenticated", exp })}.c2ln`;
const userFor = (email) => ({ id: USERS[email].id, email, aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" });
const emailOf = (req) => {
  const token = (req.headers.authorization || "").replace("Bearer ", "");
  return Object.keys(USERS).find((email) => tokenFor(email) === token);
};
const biz = {};
let bizSeq = 0;
const FULL = { business_description: "Maelezo", business_type: "production", business_structure: "sole_proprietor", business_stage: "startup", industry: "Kilimo cha mahindi", year_established: 2020, registration_type: "informal", registration_authority: null, registration_number: null, registration_date: null, registration_note: null, region_id: null, district_id: null, village_ward: "Kilungule", physical_address: "Mbagala", phone: null, email: null, website: null, main_products: "Mahindi", target_customers: null, number_of_employees: null, value_chain_key: null, challenges: null };
const mkBiz = (uid, n, name, status, extra = {}) => ({ id: `00000000-0000-4000-9100-${String(9000 + n).padStart(12, "0")}`, business_name: name, ...FULL, verification_status: status, member_feedback: null, submitted_at: status === "draft" ? null : "2026-12-01T08:00:00Z", reviewed_at: ["verified", "rejected", "requires_changes"].includes(status) ? "2026-12-02T08:00:00Z" : null, created_at: "2026-12-01T08:00:00Z", updated_at: `2026-12-0${n}T08:00:00Z`, ...extra });
function seedBiz(email, uid) {
  // Hai has three businesses in three verification states; Premium has none (empty state); Kawaida has none.
  if (email === "tdspdev+hai@gmail.com" || email.startsWith("bizedit-")) return [mkBiz(uid, 3, "Shamba la Hai", "verified"), mkBiz(uid, 2, "Duka la Hai", "requires_changes", { member_feedback: "Ongeza anwani kamili ya duka." }), mkBiz(uid, 1, "Kikundi cha Hai", "under_review", { registration_type: "formal", registration_authority: "BRELA", registration_number: "123" })];
  return [];
}
// Staff screens: mutable rows. Each test uses its own row so they do not interfere.
const STAFF_APPS = [1, 2, 3].flatMap((p) => [
  { id: `app-${p}1`, reference: `APP-2026-T${p}01`, full_name: `Mwombaji ${p} Idhini`, applicant_type: "individual", requested_category: "kawaida", region: "Dodoma", district: "Chamwino", status: "submitted", created_at: `2026-12-0${p}T09:00:00Z`, reviewed_at: null, owner: null },
  { id: `app-${p}2`, reference: `APP-2026-T${p}02`, full_name: `Mwombaji ${p} Kataa`, applicant_type: "individual", requested_category: "kawaida", region: "Dodoma", district: "Chamwino", status: "submitted", created_at: `2026-12-0${p}T10:00:00Z`, reviewed_at: null, owner: null },
  { id: `app-${p}3`, reference: `APP-2026-T${p}03`, full_name: `Mwombaji ${p} Pitia`, applicant_type: "individual", requested_category: "kawaida", region: "Dodoma", district: "Chamwino", status: "submitted", created_at: `2026-12-0${p}T11:00:00Z`, reviewed_at: null, owner: null },
]);
for (const p of [1, 2, 3]) {
  const id = `00000000-0000-4000-8000-0000000fee0${p}`;
  USERS[`receipt${p}@example.com`] = { id, name: `Mlipaji ${p} Wa Majaribio`, app: { status: "submitted", note: null } };
  STAFF_APPS.push({ id: `app-r${p}`, owner: id, email: `receipt${p}@example.com`, reference: `APP-2026-R00${p}`, full_name: `Mlipaji ${p} Wa Majaribio`, applicant_type: "individual", requested_category: "kawaida", region: "Dodoma", district: "Chamwino", status: "submitted", created_at: "2026-11-18T09:00:00Z" });
}
STAFF_APPS.push({ id: "app-own", reference: "APP-2026-T009", full_name: "Mfanyakazi Mwenyewe", applicant_type: "individual", requested_category: "hai", region: null, district: null, status: "submitted", created_at: "2026-12-04T09:00:00Z", reviewed_at: null, owner: "00000000-0000-4000-8000-0000000000a1" });
const STAFF_MEMBERS = [
  { membership_id: "m-1", user_id: "u-1", member_number: "TDSP/0100/2026", full_name: "Mwanachama Mmoja", category: "hai", status: "active", region: "Arusha", district: "Meru", valid_until: null },
  { membership_id: "m-2", user_id: "u-2", member_number: "TDSP/0101/2026", full_name: "Mwanachama Wawili", category: null, status: "active", region: null, district: null, valid_until: null },
  ...[1, 2, 3].map((p) => ({ membership_id: `m-s${p}`, user_id: `u-s${p}`, member_number: `TDSP/01${p}0/2026`, full_name: `Mwanachama ${p} Simamia`, category: "kawaida", status: "active", region: "Mbeya", district: "Rungwe", valid_until: null })),
];

const STAFF_REQUESTS = [1, 2, 3].map((p) => ({ id: `req-s${p}`, reference: `SRV/90${p}0/2026`, service_type: "training", subject: `Ombi la mafunzo ${p}`, status: "submitted", stage: null, requester_name: "Mwanachama Mmoja", created_at: "2026-12-01T09:00:00Z" }));

const log = [];
// Stand-in for migration 0021 (agents). It mirrors the ownership and limit rules so the screens can be tested.
// It is NOT the real SQL: the lock, RLS and grants are only proven on DEV.
const AGENT_LIMIT = 50;
const agents = {}; // agent id -> status
let people = {}; // person id -> { agent, name, phone, ... }
let personSeq = 0;
const personId = (n) => `00000000-0000-4000-8000-0000000b${String(n).padStart(4, "0")}`;
const mkPerson = (agent, name, phone, extra = {}) => ({ agent, full_name: name, phone, gender: "female", region: "Dodoma", district: "Chamwino", ward: "Buigiri", village: null, occupation: null, email: null, application: null, member: null, photo: true, requests: [], notifications: [], ...extra });
const seedAgents = () => {
  people = {};
  personSeq = 0;
  for (const [mail, status] of [["agent1@example.com", "active"], ["agent2@example.com", "active"], ["agent3@example.com", "active"], ["agentfull@example.com", "active"], ["agentsusp@example.com", "suspended"]]) agents[USERS[mail].id] = status;
  [1, 2, 3].forEach((k) => {
    const a = USERS[`agent${k}@example.com`].id;
    people[personId(k)] = mkPerson(a, `Mtu ${k} Mwanachama`, `+25570000010${k}`, { application: { reference: `APP-2026-A${k}`, status: "approved", review_note: null }, member: `TDSP/02${k}0/2026`, notifications: [{ id: `n-${k}`, category: "general", title: `Arifa ya mtu ${k}`, body: null, created_at: "2026-12-05T09:00:00Z", read_at: null }] });
    people[personId(10 + k)] = mkPerson(a, `Mtu ${k} Hajatuma`, `+25570000011${k}`);
  });
  for (let i = 0; i < AGENT_LIMIT; i++) people[personId(100 + i)] = mkPerson(USERS["agentfull@example.com"].id, `Mtu Kamili ${i + 1}`, `+2557100000${String(i).padStart(2, "0")}`);
};
const peopleOf = (agent) => Object.entries(people).filter(([, p]) => p.agent === agent);
// Accounts that became real only by confirming an emailed code during a test; /reset forgets them.
const lateUsers = new Set();
// Email codes owned by TDSP (migration 0019): the app server stores an HMAC and emails the code to a sink (/__mail).
const emailCodes = {}; // `${userId}:${purpose}` -> { hash, attempts }
const verifiedIds = new Set(); // accounts whose email a code verified in this run
const mails = []; // what the app server "emailed"
const UNVERIFIED = new Set(["unverified@example.com"]); // signed in, email not verified yet
let lateSeq = 0;
const SERVICE_KEY = "fake-service-role-key-for-local-tests";
const verifiedAt = (email) => ((UNVERIFIED.has(email) || lateUsers.has(email)) && !verifiedIds.has(USERS[email]?.id) ? null : "2026-11-20T00:00:00Z");
seedPriv();
seedNotifs();
seedSelection();
seedAgents();

http
  .createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      const send = (code, data) => {
        res.writeHead(code, { "content-type": "application/json", "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" });
        res.end(data === undefined ? "" : JSON.stringify(data));
      };
      if (req.method === "OPTIONS") return send(204);
      const url = new URL(req.url, "http://x");
      if (url.pathname === "/log") return send(200, log);
      if (url.pathname === "/docs-missing") { docsMissing = url.searchParams.get("on") === "1"; return send(200, { docsMissing }); }
      if (url.pathname === "/ledger-missing") { ledgerMissing = url.searchParams.get("on") === "1"; return send(200, { ledgerMissing }); }
      if (url.pathname === "/fund-missing") { fundMissing = url.searchParams.get("on") === "1"; return send(200, { fundMissing }); } // test switch: pretend 0027 is not applied
      if (url.pathname === "/reset") {
        for (const k of Object.keys(created)) delete created[k];
        payList.length = 0;
        USERS["photoflaky@example.com"].flakyUsed = false;
        for (const k of Object.keys(selection)) delete selection[k];
        seedSelection();
        for (const e of ["receipt1@example.com", "receipt2@example.com", "receipt3@example.com"]) {
          Object.assign(USERS[e], { member: false, free: false, pkg: null, number: undefined, category: undefined, app: { status: "submitted", note: null } });
          for (const x of STAFF_APPS) if (x.email === e) x.status = "submitted";
        }
        ledgerMissing = false; docsMissing = false; staffDocs = []; FUND_PROJECTS = fundSeed(); fundPayments = fundSeedPayments(); fundUses = fundUseSeed(); fundMissing = false;
        for (const k of Object.keys(priv)) delete priv[k];
        seedPriv();
        seedNotifs();
        seedAgents();
        avatarFiles.clear();
        staffProviders.length = 0;
        matches.clear();
        for (const k of Object.keys(buyerNeeds)) delete buyerNeeds[k];
        for (const x of STAFF_NEEDS) x.status = "open";
        for (const x of STAFF_LISTINGS) Object.assign(x, { status: "submitted", review_note: null });
        for (const k of Object.keys(marketListings)) delete marketListings[k];
        for (const k of Object.keys(avatarPath)) delete avatarPath[k];
        for (const e of lateUsers) delete USERS[e];
        lateUsers.clear();
        for (const k of Object.keys(emailCodes)) delete emailCodes[k];
        verifiedIds.clear();
        mails.length = 0;
        lateSeq = 0;
        log.length = 0;
        return send(200, { ok: true });
      }
      if (url.pathname === "/auth/v1/signup") {
        const b = JSON.parse(body || "{}");
        log.push({ method: "POST", table: "auth/signup", query: "", as: null, body: { email: b.email, data: b.data, hasPassword: Boolean(b.password) } });
        // Supabase email confirmation is OFF: a known address is refused, a new one gets a session at once (its email is NOT verified).
        if (USERS[b.email]) return send(422, { code: 422, error_code: "user_already_exists", msg: "User already registered" });
        USERS[b.email] = { id: `00000000-0000-4000-8000-0000000001${String(++lateSeq).padStart(2, "0")}`, name: b.data?.full_name ?? b.email };
        lateUsers.add(b.email);
        // The sign-up trigger (handle_new_user, migration 0003) moves date of birth and ID from the metadata into the restricted table.
        priv[USERS[b.email].id] = { dob: Boolean(b.data?.date_of_birth), id: Boolean(b.data?.id_number), photo: false };
        return send(200, { access_token: tokenFor(b.email), token_type: "bearer", expires_in: 3600, expires_at: exp, refresh_token: "r", user: userFor(b.email) });
      }
      // Agent server calls (service role only) and the Auth admin API they use.
      if (url.pathname === "/auth/v1/admin/users" && req.method === "POST") {
        if (req.headers.authorization !== `Bearer ${SERVICE_KEY}`) return send(401, { message: "not allowed" });
        const b = JSON.parse(body || "{}");
        log.push({ method: "POST", table: "auth/admin/create-user", query: "", as: "service", body: { email: b.email ?? null, phone: b.phone ?? null, hasPassword: Boolean(b.password) } });
        if (b.email && USERS[b.email]) return send(422, { code: 422, error_code: "email_exists", msg: "already registered" });
        const id = personId(1000 + ++personSeq);
        const m = b.user_metadata ?? {};
        people[id] = mkPerson(null, m.full_name, m.phone, { gender: m.gender, region: m.region, district: m.district, ward: m.ward, email: b.email ?? null, photo: false });
        return send(200, { id, email: b.email ?? "", phone: b.phone ?? "" });
      }
      if (req.method === "DELETE" && url.pathname.startsWith("/auth/v1/admin/users/")) { delete people[url.pathname.split("/").pop()]; return send(200, {}); }
      if (url.pathname.startsWith("/storage/v1/object/upload/sign/applicant-photos/")) {
        if (req.method === "POST") return send(200, { url: url.pathname.replace("/storage/v1", "") + "?token=synthetic" });
        return send(200, { Key: url.pathname.replace("/storage/v1/object/upload/sign/", "") });
      }
      if (["agent_check_new_person", "agent_link_client", "agent_register_client_photo"].includes(url.pathname.split("/").pop())) {
        if (req.headers.authorization !== `Bearer ${SERVICE_KEY}`) return send(401, { code: "42501", message: "permission denied" });
        const fn = url.pathname.split("/").pop();
        const a = JSON.parse(body || "{}");
        if (fn === "agent_check_new_person") {
          if (agents[a.p_agent] !== "active") return send(200, "not_agent");
          if (peopleOf(a.p_agent).length >= AGENT_LIMIT) return send(200, "limit");
          return send(200, Object.values(people).some((p) => p.agent && p.phone === a.p_phone) ? "phone_used" : "ok");
        }
        if (fn === "agent_link_client") {
          if (peopleOf(a.p_agent).length >= AGENT_LIMIT) return send(400, { code: "54000", message: "agent_limit" });
          people[a.p_client].agent = a.p_agent;
          return send(200, null);
        }
        if (people[a.p_client]?.agent !== a.p_agent) return send(403, { code: "42501", message: "forbidden" });
        people[a.p_client].photo = true;
        return send(200, null);
      }
      // The app server's "SMTP": test-only sink. GET /mails lists what was emailed.
      if (url.pathname === "/__mail" && req.method === "POST") { mails.push(JSON.parse(body || "{}")); return send(200, {}); }
      if (url.pathname === "/mails") return send(200, mails);
      // Service-role calls from the app server (email codes, password set). Never reachable by a browser session in the real database.
      const isService = req.headers.authorization === `Bearer ${SERVICE_KEY}`;
      const rpcName = url.pathname.startsWith("/rest/v1/rpc/") ? url.pathname.split("/").pop() : "";
      if (["find_user_id_by_email", "issue_email_code", "consume_email_code"].includes(rpcName)) {
        if (!isService) return send(401, { code: "42501", message: "permission denied for function " + rpcName });
        const a = JSON.parse(body || "{}");
        log.push({ method: "POST", table: "rpc/" + rpcName, query: "", as: "service", body: { purpose: a.p_purpose } }); // never the hash or the code
        if (rpcName === "find_user_id_by_email") return send(200, USERS[String(a.p_email).toLowerCase()]?.id ?? null);
        const key = `${a.p_user}:${a.p_purpose}`;
        if (rpcName === "issue_email_code") { emailCodes[key] = { hash: a.p_hash, attempts: 0 }; return send(200, null); }
        const row = emailCodes[key];
        if (!row) return send(200, "invalid");
        if (row.attempts >= 5) return send(200, "locked");
        if (row.hash !== a.p_hash) { row.attempts += 1; return send(200, "invalid"); }
        delete emailCodes[key];
        if (a.p_purpose === "signup") verifiedIds.add(a.p_user);
        return send(200, "ok");
      }
      if (req.method === "PUT" && url.pathname.startsWith("/auth/v1/admin/users/")) {
        if (!isService) return send(401, { message: "not allowed" });
        log.push({ method: "PUT", table: "auth/admin/update-user", query: "", as: "service", body: { hasPassword: Boolean(JSON.parse(body || "{}").password) } });
        return send(200, { id: url.pathname.split("/").pop() });
      }
      if (url.pathname === "/auth/v1/token") {
        const email = JSON.parse(body || "{}").email;
        if (email === "unconfirmed@example.com") return send(400, { code: 400, error_code: "email_not_confirmed", msg: "Email not confirmed", message: "Email not confirmed" });
        if (!USERS[email]) return send(400, { code: "invalid_credentials", message: "Invalid login credentials" });
        return send(200, { access_token: tokenFor(email), token_type: "bearer", expires_in: 3600, expires_at: exp, refresh_token: "r", user: userFor(email) });
      }
      const email = emailOf(req);
      if (url.pathname === "/auth/v1/logout") return send(204);
      if (url.pathname === "/auth/v1/user") return email ? send(200, userFor(email)) : send(401, { message: "no session" });
      const fnName = url.pathname.startsWith("/rest/v1/rpc/") ? url.pathname.split("/").pop() : "";
      if (email && /^(get_my_agent_state|agent_|admin_(list_agent|appoint_agent|set_agent|reassign_client))/.test(fnName)) {
        const me = USERS[email].id;
        const a = JSON.parse(body || "{}");
        const deny = () => send(403, { code: "42501", message: "forbidden" });
        log.push({ method: "POST", table: "rpc/" + fnName, query: "", as: email, keys: Object.keys(a) });
        if (fnName === "get_my_agent_state") return send(200, { status: agents[me] ?? "none", people: peopleOf(me).length, limit: AGENT_LIMIT });
        if (fnName.startsWith("admin_")) {
          if (!USERS[email].staff?.includes("agents")) return deny();
          if (fnName === "admin_list_agents") return send(200, Object.entries(agents).map(([id, status]) => ({ user_id: id, full_name: Object.values(USERS).find((x) => x.id === id)?.name, phone: null, status, appointed_at: "2026-12-01T09:00:00Z", people: peopleOf(id).length, people_limit: AGENT_LIMIT })));
          if (fnName === "admin_list_agent_clients") return send(200, peopleOf(a.p_agent).map(([id, p]) => ({ client_id: id, full_name: p.full_name, phone: p.phone, registered_at: "2026-12-01T09:00:00Z", application_status: p.application?.status ?? null })));
          if (fnName === "admin_appoint_agent") { const t = USERS[String(a.p_email).toLowerCase()]; if (!t) return send(400, { code: "P0002", message: "no_verified_account" }); agents[t.id] = "active"; return send(200, t.id); }
          return send(200, null); // status and reassignment: accepted but not applied, so parallel tests are not disturbed
        }
        if (agents[me] !== "active") return deny();
        if (fnName === "agent_list_clients") return send(200, peopleOf(me).map(([id, p]) => ({ client_id: id, full_name: p.full_name, phone: p.phone, registered_at: "2026-12-01T09:00:00Z", application_reference: p.application?.reference ?? null, application_status: p.application?.status ?? null, member_number: p.member, member_status: p.member ? "active" : null })));
        const p = people[a.p_client];
        if (!p || p.agent !== me) return deny(); // someone else's person and an unknown id look the same
        if (fnName === "agent_owns_client") return send(200, true);
        if (fnName === "agent_client_overview") return send(200, {
          profile: { full_name: p.full_name, phone: p.phone, gender: p.gender, region: p.region, district: p.district, ward: p.ward, village: p.village, occupation: p.occupation, email: p.email },
          access: p.member ? { status: "active", member_number: p.member, category: "kawaida", approved_at: "2026-11-20T09:00:00Z", applied_at: "2026-11-18T09:00:00Z", entitlements: [P] } : { status: "none" },
          application: p.application ? { ...p.application, created_at: "2026-11-18T09:00:00Z", reviewed_at: p.member ? "2026-11-19T09:00:00Z" : null } : null,
          details: { date_of_birth: true, identification: true, photo: p.photo },
          notifications: p.notifications, requests: p.requests,
        });
        if (fnName === "agent_update_client_profile") { Object.assign(p, { region: a.p_region, district: a.p_district, ward: a.p_ward, occupation: a.p_occupation }); return send(200, null); }
        if (fnName === "agent_submit_application") {
          if (p.application?.status === "submitted") return send(400, { code: "23505", message: "application_exists" });
          if (!p.photo) return send(400, { code: "22023", message: "private_details_incomplete" });
          p.application = { reference: `APP-2026-AG${a.p_client.slice(-4)}`, status: "submitted", review_note: null };
          return send(200, p.application.reference);
        }
        if (fnName === "agent_submit_service_request") {
          if (!p.member) return send(403, { code: "42501", message: "not_a_member" });
          const n = p.requests.length + 1;
          p.requests.unshift({ id: `00000000-0000-4000-9200-${a.p_client.slice(-6)}${String(n).padStart(6, "0")}`, reference: `SRV/7${a.p_client.slice(-2)}${n}/2026`, service_type: a.p_service_type, subject: a.p_subject, status: "submitted", stage: null, created_at: "2026-12-07T09:00:00Z", updated_at: "2026-12-07T09:00:00Z", closed_at: null });
          return send(200, [{ id: p.requests[0].id, reference: p.requests[0].reference }]);
        }
        return send(404, { message: "not faked" });
      }
      // The signed image itself is fetched by the browser with no auth header (the token is in the URL).
      {
        const who = USERS[email];
        const fn = url.pathname.startsWith("/rest/v1/rpc/") ? url.pathname.split("/").pop() : "";
        const verifier = who?.staff?.includes("applications");
        const deny = () => send(403, { code: "42501", message: "not_authorised" });
        const view = (p) => ({ id: p.id, transaction_ref: p.ref, amount_tzs: p.amount, paid_on: p.paidOn, status: p.status, reject_reason: p.reason, created_at: "2026-12-08T09:00:00Z" });
        if (req.method === "POST" && url.pathname.startsWith("/storage/v1/object/sign/applicant-id-documents/")) return who?.staff?.includes("private") ? send(200, { signedURL: url.pathname.replace("/storage/v1", "") + "?token=synthetic" }) : deny();
        if (req.method === "POST" && url.pathname.startsWith("/storage/v1/object/sign/applicant-photos/")) return who?.staff?.includes("private") ? send(200, { signedURL: url.pathname.replace("/storage/v1", "") + "?token=synthetic" }) : deny();
      if (url.pathname.startsWith("/storage/v1/object/documents/") && req.method === "POST") return send(200, { Key: url.pathname.replace("/storage/v1/object/", "") });
      if (url.pathname.startsWith("/storage/v1/object/payment-receipts/") && req.method === "POST") return send(200, { Key: url.pathname.replace("/storage/v1/object/", "") });
        if (url.pathname.startsWith("/storage/v1/object/sign/payment-receipts/")) return verifier ? send(200, { signedURL: url.pathname.replace("/storage/v1", "") + "?token=synthetic" }) : deny();
        const pview = (p) => ({ id: p.id, transaction_ref: p.ref, amount_tzs: p.amount, joining_tzs: p.joining, plan: p.plan, category: p.category, paid_on: p.paidOn, status: p.status, reject_reason: p.reason, created_at: "2026-12-08T09:00:00Z" });
        const mineOf = (id) => payList.filter((p) => p.userId === id);
        if (who && fn === "get_my_billing") {
          const mp = mineOf(who.id);
          const state = who.pkg || who.member ? "active" : isFree(who) ? "free" : "none";
          const joiningDue = state === "none" && Boolean(who.app || created[who.id]) && !mp.some((p) => p.joining > 0 && p.status !== "rejected");
          const fees = [...Object.entries(FEE).flatMap(([category, v]) => Object.entries(v).map(([plan, amount_tzs]) => ({ category, plan, amount_tzs }))), { category: "all", plan: "joining", amount_tzs: JOIN }];
          return send(200, { state, joining_due: joiningDue, joining_tzs: JOIN, fees, selection: selection[who.id] ?? null, payment: mp.length ? pview(mp[mp.length - 1]) : null, history: mp.slice().reverse().map(pview) });
        }
        if (who && fn === "select_my_package") {
          const a = JSON.parse(body || "{}");
          if (!isMem(who)) return send(403, { code: "42501", message: "not_a_member" });
          if (mineOf(who.id).some((p) => p.status === "submitted")) return send(409, { code: "23505", message: "payment_exists" });
          selection[who.id] = { category: a.p_category, plan: a.p_plan };
          return send(204);
        }
        if (who && fn === "submit_membership_payment") {
          const a = JSON.parse(body || "{}");
          // Like the real data service: this function has no default values, so every argument must be present (null is fine).
          if (["p_ref", "p_plan", "p_category", "p_paid_on", "p_path"].some((k) => !(k in a))) return send(404, { code: "PGRST202", message: "Could not find the function public.submit_membership_payment in the schema cache" });
          if (payList.some((p) => p.status !== "rejected" && p.ref === a.p_ref)) return send(409, { code: "23505", message: "reference_used" });
          if (mineOf(who.id).some((p) => p.status === "submitted")) return send(409, { code: "23505", message: "payment_exists" });
          let plan = null, category = null, joining = 0, amount;
          if (isMem(who)) {
            plan = a.p_plan ?? selection[who.id]?.plan; category = a.p_category ?? selection[who.id]?.category;
            if (!plan || !category) return send(400, { code: "22023", message: "package_required" });
            amount = FEE[category][plan];
          } else {
            if (a.p_plan || a.p_category) return send(400, { code: "22023", message: "joining_fee_only" });
            if (mineOf(who.id).some((p) => p.joining > 0 && p.status !== "rejected")) return send(409, { code: "23505", message: "payment_exists" });
            joining = JOIN; amount = JOIN;
          }
          const p = { id: `pay-${payList.length + 1}`, userId: who.id, ref: a.p_ref, amount, joining, plan, category, paidOn: a.p_paid_on, path: a.p_path, status: "submitted", reason: null };
          payList.push(p);
          return send(200, p.id);
        }
        if (["staff_application_payments", "staff_open_receipt", "review_membership_payment", "staff_pending_payments", "staff_list_membership_payments"].includes(fn)) {
          if (!verifier) return deny();
          const a = JSON.parse(body || "{}");
          if (fn === "staff_list_membership_payments") { // stand-in for the DRAFT migration 0030
            if (ledgerMissing) return send(404, { code: "PGRST202", message: "Could not find the function public.staff_list_membership_payments" });
            return send(200, payList.map((p) => ({ id: p.id, application_id: STAFF_APPS.find((x) => x.owner === p.userId)?.id ?? null, full_name: userById(p.userId)?.name ?? null, member_number: userById(p.userId)?.number ?? null, transaction_ref: p.ref, amount_tzs: p.amount, joining_tzs: p.joining, plan: p.plan, category: p.category, paid_on: p.paidOn, status: p.status, reject_reason: p.reason ?? null, verified_by_name: p.status === "submitted" ? null : "Mfanyakazi Wa Majaribio", verified_at: p.status === "submitted" ? null : "2026-12-09T09:00:00Z", created_at: "2026-12-08T09:00:00Z" })));
          }
          if (fn === "staff_pending_payments") {
            return send(200, payList.filter((p) => p.status === "submitted").map((p) => ({ id: p.id, application_id: STAFF_APPS.find((x) => x.owner === p.userId)?.id ?? "app-none", full_name: userById(p.userId)?.name ?? null, member_number: userById(p.userId)?.number ?? null, transaction_ref: p.ref, amount_tzs: p.amount, paid_on: p.paidOn, plan: p.plan, category: p.category, joining_tzs: p.joining, created_at: "2026-12-08T09:00:00Z" })));
          }
          if (fn === "staff_application_payments") return send(200, mineOf(STAFF_APPS.find((x) => x.id === a.p_application)?.owner).map(pview));
          const p = payList.find((x) => x.id === a.p_payment);
          if (!p) return send(400, { code: "22023", message: "not_found" });
          if (fn === "staff_open_receipt") return send(200, p.path);
          if (p.userId === who.id) return send(403, { code: "42501", message: "own_payment" });
          p.status = a.p_decision; p.reason = a.p_reason ?? null;
          if (a.p_decision === "verified" && p.plan) {
            const payer = userById(p.userId);
            Object.assign(payer, { pkg: { category: p.category, plan: p.plan, until: p.plan === "monthly" ? "2027-01-09" : "2027-12-09" }, free: false, member: true, category: p.category });
            delete selection[p.userId];
          }
          return send(200, null);
        }
        const target = STAFF_APPS.find((x) => x.owner && x.email && (url.search.includes(`application_id=eq.${x.id}`) || url.search.includes(`id=eq.${x.id}&`) || url.search.endsWith(`id=eq.${x.id}`)));
        if (target && url.pathname === "/rest/v1/memberships") return send(200, target.status === "approved" ? [{ member_number: "TDSP/9900/2026", approved_at: "2026-12-08T09:00:00Z" }] : []);
        if (target && url.pathname === "/rest/v1/membership_applications") return send(200, [{ full_name: target.full_name, email: target.email }]);
        if (fn === "review_membership_application") {
          const a = JSON.parse(body || "{}");
          const app = STAFF_APPS.find((x) => x.id === a.p_id && x.email);
          const mp = app ? mineOf(app.owner) : [];
          if (a.p_decision === "approved" && mp.length && !mp.some((x) => x.status === "verified")) return send(400, { code: "23514", message: "payment_not_verified" });
          if (app && verifier && a.p_decision === "approved") { Object.assign(USERS[app.email], { free: true, member: false, number: "TDSP/9900/2026", app: { status: "approved", note: null } }); if (created[app.owner]) created[app.owner].status = "approved"; }
        }
      }
      if (req.method === "POST" && url.pathname === "/storage/v1/object/sign/documents") return send(200, JSON.parse(body || "{}").paths.map((path) => ({ path, signedURL: `/object/sign/documents/${path}?token=synthetic`, error: null })));
      if (req.method === "GET" && url.pathname.startsWith("/storage/v1/object/sign/member-avatars/")) {
        const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
        res.writeHead(200, { "content-type": "image/png", "access-control-allow-origin": "*" });
        return res.end(png);
      }
      if (url.pathname.startsWith("/storage/v1/")) {
        log.push({ method: req.method, table: url.pathname, query: url.search, as: email ?? null, bytes: body.length });
        if (!email) return send(401, { message: "no session" });
        if (req.method === "POST" && url.pathname.startsWith("/storage/v1/object/applicant-id-documents/")) {
          if (USERS[email].idDocFail) return send(500, { message: "synthetic storage failure" });
          return send(200, { Key: url.pathname.replace("/storage/v1/object/", "") });
        }
        if (req.method === "POST" && url.pathname.startsWith("/storage/v1/object/applicant-photos/")) {
          if (USERS[email].photoFail) return send(500, { message: "synthetic storage failure" });
          // Like a session that is not ready yet: the first photo upload is refused, the next one works.
          if (USERS[email].photoFlaky && !USERS[email].flakyUsed) { USERS[email].flakyUsed = true; return send(401, { message: "no session yet" }); }
          return send(200, { Key: url.pathname.replace("/storage/v1/object/", "") });
        }
        const AV = "/storage/v1/object/member-avatars/";
        if (req.method === "POST" && url.pathname.startsWith(AV)) {
          const path = decodeURIComponent(url.pathname.slice(AV.length));
          if (!path.startsWith(USERS[email].id + "/")) return send(403, { message: "new row violates row-level security policy" }); // own folder only
          avatarFiles.add(path);
          return send(200, { Key: "member-avatars/" + path });
        }
        if (req.method === "DELETE" && url.pathname === "/storage/v1/object/member-avatars") {
          const b = JSON.parse(body || "{}");
          for (const x of b.prefixes ?? []) if (String(x).startsWith(USERS[email].id + "/")) avatarFiles.delete(x);
          return send(200, []);
        }
        if (req.method === "POST" && url.pathname.startsWith("/storage/v1/object/sign/member-avatars/")) {
          const path = decodeURIComponent(url.pathname.slice("/storage/v1/object/sign/member-avatars/".length));
          if (!path.startsWith(USERS[email].id + "/") || !avatarFiles.has(path)) return send(400, { message: "Object not found" });
          return send(200, { signedURL: "/object/sign/member-avatars/" + path + "?token=synthetic" });
        }
        return send(404, { message: "not faked" });
      }
      if (!url.pathname.startsWith("/rest/v1/")) return send(404, { message: "not faked" });

      const keys = (() => { try { return body && (req.method === "PATCH" || req.method === "POST") ? Object.keys(JSON.parse(body)) : undefined; } catch { return undefined; } })();
      log.push({ method: req.method, table: url.pathname.slice(9), query: url.search, as: email ?? null, ...(keys ? { keys } : {}) }); // keys: which columns a write sent (never the values)
      const u = USERS[email];
      // Published content and the member marketplace (0013-0015): one synthetic record each, never shown outside tests.
      const publicFn = url.pathname.startsWith("/rest/v1/rpc/") ? url.pathname.split("/").pop() : "";
      // Project funding (0027) stand-in. Synthetic projects only; NO row level security here (proved by supabase/verification/0027_*.sql on DEV).
      if (url.pathname === "/rest/v1/projects" && req.method === "GET") return send(200, FUND_PROJECTS.map((x) => ({ ...x })));
      if (publicFn === "get_project_funding") {
        if (fundMissing) return send(404, { code: "PGRST202", message: "Could not find the function public.get_project_funding" });
        return send(200, FUND_PROJECTS.filter((x) => x.funding_target_tzs).map((x) => fundingRow(x)));
      }
      if (url.pathname === "/rest/v1/project_contribution_payments" && req.method === "GET") {
        if (!u?.staff?.includes("funding")) return send(200, []); // row security: no permission, no rows
        return send(200, fundPayments.map((x) => ({ ...x, project_contributions: { project_id: x.project_id, donor_display_name: x.donor } })));
      }
      if (publicFn === "admin_monitoring_summary") { // stand-in for 0025: admins only, synthetic counts
        if (!(u?.roles ?? []).includes("admin")) return send(403, { code: "42501", message: "forbidden" });
        return send(200, { checked_at: "2026-12-15T09:00:00Z", pending_registrations: 4, joining_receipts_waiting: 3, package_payments_waiting: 2, rejected_payments_7d: 1, members_total: 9, members_with_package: 6, members_in_grace: 1, members_basic_access: 2, admin_actions_7d: 17, recent_actions: [] });
      }
      if (publicFn === "get_project_fund_uses") {
        if (fundMissing) return send(404, { code: "PGRST202", message: "Could not find the function public.get_project_fund_uses" });
        const open = new Set(FUND_PROJECTS.filter((x) => x.publication_status === "published" && x.status === "completed" && x.fund_use_published_at).map((x) => x.id));
        return send(200, fundUses.filter((x) => open.has(x.project_id)).map(({ created_by, ...x }) => x));
      }
      if (url.pathname === "/rest/v1/project_fund_uses" && req.method === "GET") return send(200, u?.staff?.includes("funding") ? fundUses : []);
      if (["staff_upsert_project_fund_use", "staff_delete_project_fund_use", "staff_publish_project_fund_use"].includes(publicFn)) {
        const a = JSON.parse(body || "{}");
        if (!u?.staff?.includes("funding")) return send(403, { code: "42501", message: "forbidden" });
        const collected = (pid) => fundPayments.filter((y) => y.project_id === pid && y.verification_status === "verified").reduce((t, y) => t + y.amount_tzs, 0);
        const err = (code, message) => send(code === "55006" ? 400 : code === "42501" ? 403 : 400, { code, message });
        if (publicFn === "staff_upsert_project_fund_use") {
          const x = FUND_PROJECTS.find((y) => y.id === a.p_project);
          if (!x || x.publication_status === "draft") return err("22023", "project_not_found");
          if (x.fund_use_published_at) return err("55006", "published_locked");
          if (!String(a.p_desc_sw ?? "").trim() || !String(a.p_desc_en ?? "").trim()) return err("22023", "description_required");
          if (!(a.p_amount > 0)) return err("22023", "bad_amount");
          const others = fundUses.filter((y) => y.project_id === x.id && y.id !== a.p_id).reduce((t, y) => t + y.amount_tzs, 0);
          if (others + a.p_amount > collected(x.id)) return err("22023", "exceeds_collected");
          if (a.p_id) { const l = fundUses.find((y) => y.id === a.p_id && y.project_id === x.id); if (!l) return err("P0002", "not_found"); Object.assign(l, { description_sw: a.p_desc_sw, description_en: a.p_desc_en, amount_tzs: a.p_amount, sort_order: a.p_sort }); return send(200, l.id); }
          const id = `use-${fundUses.length + 10}-${Date.now()}`; fundUses.push({ id, project_id: x.id, description_sw: a.p_desc_sw, description_en: a.p_desc_en, amount_tzs: a.p_amount, sort_order: a.p_sort, created_by: u.id }); return send(200, id);
        }
        if (publicFn === "staff_delete_project_fund_use") {
          const l = fundUses.find((y) => y.id === a.p_id); if (!l) return err("P0002", "not_found");
          if (FUND_PROJECTS.find((y) => y.id === l.project_id)?.fund_use_published_at) return err("55006", "published_locked");
          fundUses = fundUses.filter((y) => y.id !== a.p_id); return send(200, null);
        }
        const x = FUND_PROJECTS.find((y) => y.id === a.p_project); if (!x) return err("22023", "project_not_found");
        if (a.p_publish) {
          if (x.publication_status !== "published" || x.status !== "completed") return err("22023", "project_not_completed");
          const mine = fundUses.filter((y) => y.project_id === x.id);
          if (!mine.length) return err("22023", "no_lines");
          if (mine.some((y) => y.created_by === u.id)) return err("42501", "own_record");
          x.fund_use_published_at = new Date().toISOString(); x.fund_use_published_by = u.id;
        } else { x.fund_use_published_at = null; x.fund_use_published_by = null; }
        return send(200, null);
      }
      if (["staff_project_funding_overview", "staff_set_project_funding", "staff_record_project_contribution", "staff_decide_project_payment"].includes(publicFn)) {
        const a = JSON.parse(body || "{}");
        if (!u?.staff?.includes("funding")) return send(403, { code: "42501", message: "forbidden" });
        if (publicFn === "staff_project_funding_overview") return send(200, FUND_PROJECTS.map((x) => { const f = fundingRow(x); const pend = fundPayments.filter((y) => y.project_id === x.id && y.verification_status === "pending_verification"); return { project_id: x.id, slug: x.slug, title_sw: x.title_sw, title_en: x.title_en, publication_status: x.publication_status, target_tzs: x.funding_target_tzs, funding_deadline: x.funding_deadline, funding_state: x.funding_state, verified_tzs: f?.received_tzs ?? 0, pending_tzs: pend.reduce((t, y) => t + y.amount_tzs, 0), remaining_tzs: f?.remaining_tzs ?? null, percent: f?.percent ?? null, verified_count: f?.contributions ?? 0, pending_count: pend.length }; }));
        if (publicFn === "staff_set_project_funding") { const x = FUND_PROJECTS.find((y) => y.id === a.p_project); if (!x) return send(400, { code: "P0002", message: "not_found" }); x.funding_target_tzs = a.p_target; x.funding_deadline = a.p_deadline; x.funding_state = a.p_state; return send(200, null); }
        if (publicFn === "staff_record_project_contribution") {
          const x = FUND_PROJECTS.find((y) => y.id === a.p_project);
          if (!x || x.publication_status !== "published") return send(400, { code: "22023", message: "project_not_published" });
          if (!(a.p_amount > 0)) return send(400, { code: "22023", message: "bad_amount" });
          const id = `pay-${fundPayments.length + 1}`; fundPayments.unshift({ id, project_id: x.id, donor: a.p_donor_name, amount_tzs: a.p_amount, payment_channel: a.p_channel, payment_reference: a.p_reference, received_on: a.p_received_on, verification_status: "pending_verification", recorded_by: u.id, verification_note: null, created_at: new Date().toISOString() });
          return send(200, id);
        }
        const pay = fundPayments.find((y) => y.id === a.p_payment);
        if (!pay) return send(400, { code: "P0002", message: "not_found" });
        if (["verified", "rejected"].includes(a.p_decision) && pay.recorded_by === u.id) return send(403, { code: "42501", message: "own_record" });
        if (a.p_decision !== "verified" && !String(a.p_note ?? "").trim()) return send(400, { code: "22023", message: "note_required" });
        const ok = a.p_decision === "reversed" ? pay.verification_status === "verified" : pay.verification_status === "pending_verification";
        if (!ok) return send(400, { code: "55006", message: "already_decided" });
        pay.verification_status = a.p_decision; pay.verification_note = a.p_note ?? null; return send(200, null);
      }
      if (publicFn === "get_published_documents" && !u?.staff) return send(200, [{ id: "00000000-0000-4000-8000-0000000d0001", document_number: 1, document_code: "SYN-1", title_sw: "Waraka wa Majaribio", title_en: "Synthetic Test Paper", description_sw: "Maelezo ya majaribio.", description_en: "Test description.", category_key: null, version_label: "1", file_format: "pdf", size_bytes: 20000, effective_date: null, storage_path: "syn/1.pdf" }]);
      if (publicFn === "get_published_providers") return send(200, [{ id: "00000000-0000-4000-8000-0000000b0001", name: "Mtoa Huduma wa Majaribio", category_key: "syn", description_sw: "Maelezo ya majaribio.", description_en: "Test description.", region_id: null, district_id: null, contact_phone: null, contact_email: null, verification_status: "unverified" }]);
      if (["staff_list_market_listings", "staff_review_market_listing", "staff_list_providers", "staff_upsert_provider", "staff_set_provider_status"].includes(publicFn)) {
        const a = JSON.parse(body || "{}");
        if (!u?.staff?.includes(publicFn.includes("provider") ? "providers" : "marketplace")) return send(403, { code: "42501", message: "forbidden" });
        if (publicFn === "staff_list_market_listings") return send(200, [...STAFF_LISTINGS, APPROVED_FOR_MATCH]);
        if (publicFn === "staff_review_market_listing") { const row = STAFF_LISTINGS.find((x) => x.id === a.p_id && x.status === "submitted"); if (!row) return send(400, { code: "22023", message: "not_reviewable" }); row.status = a.p_decision; row.review_note = a.p_note ?? null; return send(200, null); }
        if (publicFn === "staff_list_providers") return send(200, staffProviders);
        if (publicFn === "staff_upsert_provider") {
          const fields = { name: a.p_name, category_key: a.p_category, description_sw: a.p_desc_sw, description_en: a.p_desc_en, region_id: a.p_region, district_id: a.p_district, contact_phone: a.p_phone, contact_email: a.p_email, contact_public: a.p_contact_public };
          const row = a.p_id ? staffProviders.find((x) => x.id === a.p_id) : null;
          if (row) Object.assign(row, fields); else staffProviders.unshift({ id: `prv-${staffProviders.length + 1}`, verification_status: "unverified", publication_status: "draft", ...fields });
          return send(200, row?.id ?? staffProviders[0].id);
        }
        const row = staffProviders.find((x) => x.id === a.p_id);
        if (!row) return send(400, { code: "P0002", message: "not_found" });
        row.verification_status = a.p_verification; row.publication_status = a.p_publication; return send(200, null);
      }
      if (["staff_list_buyer_requirements", "staff_create_match"].includes(publicFn)) {
        const a = JSON.parse(body || "{}");
        if (!u?.staff?.includes("marketplace")) return send(403, { code: "42501", message: "forbidden" });
        if (publicFn === "staff_list_buyer_requirements") return send(200, STAFF_NEEDS);
        const need = STAFF_NEEDS.find((x) => x.id === a.p_requirement);
        if (matches.has(`${a.p_listing}:${a.p_requirement}`)) return send(409, { code: "23505", message: "duplicate" });
        if (!need) return send(400, { code: "22023", message: "requirement_not_open" });
        matches.add(`${a.p_listing}:${a.p_requirement}`); need.status = "matched"; return send(200, "match-1");
      }
      if (["get_my_buyer_requirements", "submit_buyer_requirement", "withdraw_my_buyer_requirement"].includes(publicFn)) {
        if (!u) return send(401, { code: "42501", message: "not_authenticated" });
        const a = JSON.parse(body || "{}");
        const mine = (buyerNeeds[u.id] ??= []);
        if (publicFn === "get_my_buyer_requirements") return send(200, mine);
        if (publicFn === "withdraw_my_buyer_requirement") { const row = mine.find((x) => x.id === a.p_id); if (row) row.status = "withdrawn"; return send(200, null); }
        const id = `need-${++listingSeq}`;
        mine.unshift({ id, product: a.p_product, quantity_note: a.p_quantity_note, needed_by: a.p_needed_by, status: "open", created_at: "2026-12-08T09:00:00Z" });
        return send(200, id);
      }
      if (url.pathname === "/rest/v1/provider_categories" && email === "staffnocat@example.com") return send(200, []);
      if (url.pathname === "/rest/v1/provider_categories") return send(200, [{ key: "syn", name_sw: "Aina ya majaribio", name_en: "Test type" }]);
      if (["get_approved_market_listings", "get_my_market_listings", "submit_market_listing", "withdraw_my_market_listing"].includes(publicFn)) {
        if (!u) return send(401, { code: "42501", message: "not_authenticated" });
        const a = JSON.parse(body || "{}");
        const mine = (marketListings[u.id] ??= []);
        if (publicFn === "get_my_market_listings") return send(200, mine);
        if (publicFn === "withdraw_my_market_listing") { const row = mine.find((x) => x.id === a.p_id); if (!row) return send(400, { code: "P0002", message: "not_found" }); row.status = "withdrawn"; return send(200, null); }
        const access = ACCESS[email];
        if (!(u.member && (!access || access.status === "active"))) return send(400, { code: "42501", message: "not_a_member" });
        if (publicFn === "get_approved_market_listings") return send(200, [{ id: "00000000-0000-4000-8000-0000000c0001", produce: "Zao la Majaribio", value_chain_key: null, quantity_note: "Magunia 3", region_id: null, district_id: null, available_from: "2026-12-10", available_until: null, created_at: "2026-12-01T09:00:00Z" }]);
        const id = `00000000-0000-4000-8000-0000000c1${String(++listingSeq).padStart(3, "0")}`;
        mine.unshift({ id, produce: a.p_produce, quantity_note: a.p_quantity_note, available_from: a.p_from, available_until: a.p_until, status: "submitted", review_note: null, created_at: "2026-12-08T09:00:00Z" });
        return send(200, id);
      }
      if (url.pathname === "/rest/v1/user_roles" && req.method === "GET") {
        const mine = (url.searchParams.get("user_id") ?? "").replace("eq.", "");
        const all = Object.values(USERS).flatMap((x) => (x.roles ?? []).map((role) => ({ user_id: x.id, role, granted_at: "2026-11-20T09:00:00Z" })));
        const admin = (u?.roles ?? []).includes("admin");
        return send(200, mine ? all.filter((r) => r.user_id === mine && (admin || r.user_id === u?.id)) : admin ? all : all.filter((r) => r.user_id === u?.id));
      }
      if (url.pathname === "/rest/v1/audit_log" && req.method === "GET") {
        return send(200, (u?.roles ?? []).includes("admin") ? [{ id: 2, actor_id: u.id, action: "membership.approved", entity_type: "membership_application", entity_id: "00000000-0000-4000-8000-0000000000aa", details: { member_number: "TDSP/9000/2026" }, created_at: "2026-12-05T09:00:00Z" }, { id: 1, actor_id: null, action: "permission.granted", entity_type: "staff_permissions", entity_id: null, details: {}, created_at: "2026-12-04T09:00:00Z" }] : []);
      }
      if (url.pathname === "/rest/v1/profiles" && req.method === "GET" && (url.searchParams.get("id") ?? "").startsWith("in.")) {
        return send(200, Object.values(USERS).filter((x) => url.searchParams.get("id").includes(x.id)).map((x) => ({ id: x.id, full_name: x.name })));
      }
      const extraFn = url.pathname.startsWith("/rest/v1/rpc/") ? url.pathname.split("/").pop() : "";
      if (u?.staff && ["staff_work_queue", "staff_application_detail", "staff_farmer_group_summary", "staff_list_documents", "staff_upsert_document", "staff_add_document_version", "staff_set_document_status", "staff_list_service_requests", "staff_update_service_request", "get_published_documents", "report_period_summary", "admin_get_applicant_private", "admin_get_applicant_id_document", "admin_grant_permission", "admin_revoke_permission"].includes(extraFn)) {
        const a = JSON.parse(body || "{}");
        const can = (k) => u.staff.includes(k);
        const deny = () => send(403, { code: "42501", message: "forbidden" });
        if (extraFn === "staff_work_queue") return send(200, { ...(can("applications") ? { applications_waiting: { count: 2 } } : {}), ...(can("services") ? { requests_open: { count: 1 } } : {}), ...(can("marketplace") ? { listings_waiting: { count: 0 } } : {}), ...(can("providers") ? { providers_unverified: { count: 0 } } : {}) });
        if (extraFn === "staff_farmer_group_summary") { // stand-in for the DRAFT migration 0031 (synthetic rows)
          if (!can("overview")) return deny();
          if (ledgerMissing) return send(404, { code: "PGRST202", message: "Could not find the function public.staff_farmer_group_summary" });
          return send(200, [
            { region: "Dodoma", district: "Chamwino", farmers_active: 7, farmers_inactive: 1, farmers_sample: 8, groups_active: 2, groups_inactive: 0, groups_sample: 2 },
            { region: "Dodoma", district: "Kongwa", farmers_active: 5, farmers_inactive: 0, farmers_sample: 5, groups_active: 1, groups_inactive: 0, groups_sample: 1 },
            { region: "Arusha", district: "Meru", farmers_active: 6, farmers_inactive: 0, farmers_sample: 6, groups_active: 1, groups_inactive: 1, groups_sample: 2 },
          ]);
        }
        if (extraFn === "staff_application_detail") { // stand-in for the DRAFT migration 0029
          if (!can("applications")) return deny();
          const x = STAFF_APPS.find((r) => r.id === a.p_id);
          return send(200, x ? [{ id: x.id, reference: x.reference, user_id: x.owner ?? "00000000-0000-4000-8000-00000000ab01", full_name: x.full_name, applicant_type: x.applicant_type, applicant_type_other: null, requested_category: x.requested_category, region: x.region, district: x.district, ward: "Kata ya Majaribio", village: null, occupation: "Mkulima", status: x.status, review_note: null, reviewed_at: x.reviewed_at ?? null, created_at: x.created_at }] : []);
        }
        if (extraFn === "staff_upsert_document") { // stand-ins for the document functions (and the DRAFT 0032 list)
          if (!can("documents")) return deny();
          if (staffDocs.some((x) => x.document_code === a.p_code)) return send(409, { code: "23505", message: "duplicate" });
          const id = `00000000-0000-4000-8000-00000000d${String(staffDocs.length + 1).padStart(3, "0")}`;
          staffDocs.push({ id, document_code: a.p_code, title_sw: a.p_title_sw, title_en: a.p_title_en, description_sw: a.p_desc_sw, description_en: a.p_desc_en, category_key: a.p_category, status: "draft", version_label: null, file_format: null, size_bytes: 0, storage_path: "", created_at: new Date().toISOString(), updated_at: new Date().toISOString(), created_by_name: "Mfanyakazi Wa Majaribio" });
          return send(200, id);
        }
        if (extraFn === "staff_add_document_version") { if (!can("documents")) return deny(); const x = staffDocs.find((d) => d.id === a.p_document); if (!x) return send(400, { code: "P0002", message: "not_found" }); Object.assign(x, { version_label: a.p_version_label, file_format: a.p_file_format, size_bytes: a.p_size, storage_path: `${a.p_document}/${a.p_version_id}.${a.p_file_format}` }); return send(200, null); }
        if (extraFn === "staff_set_document_status") { if (!can("documents")) return deny(); if (!["draft", "published", "archived"].includes(a.p_status)) return send(400, { code: "22023", message: "invalid_status" }); const x = staffDocs.find((d) => d.id === a.p_id); if (!x) return send(400, { code: "P0002", message: "not_found" }); x.status = a.p_status; return send(200, null); }
        if (extraFn === "staff_list_documents") {
          if (!can("documents")) return deny();
          if (docsMissing) return send(404, { code: "PGRST202", message: "Could not find the function public.staff_list_documents" });
          return send(200, staffDocs);
        }
        if (extraFn === "get_published_documents") return send(200, staffDocs.filter((x) => x.status === "published" && x.version_label));
        if (extraFn === "staff_list_service_requests") return can("services") ? send(200, STAFF_REQUESTS) : deny();
        if (extraFn === "staff_update_service_request") { if (!can("services")) return deny(); const r = STAFF_REQUESTS.find((x) => x.id === a.p_id); r.status = a.p_status; r.stage = a.p_stage; return send(200, null); }
        if (extraFn === "report_period_summary") return can("reports") ? send(200, { applications_received: 3, applications_approved: 1, requests_received_by_type: { training: 2 }, matches_made: 0 }) : deny();
        if (extraFn === "admin_get_applicant_id_document") return can("private") ? send(200, [{ id_document_path: "synthetic-user/id.pdf", id_document_content_type: "application/pdf" }]) : deny();
        if (extraFn === "admin_get_applicant_private") return can("private") ? send(200, [{ date_of_birth: "1990-01-02", id_type: "nida", id_number: "SYNTHETIC-123", photo_path: "synthetic-user/photo.jpg" }]) : deny();
        return can("reports") ? send(400, { code: "42501", message: "forbidden" }) : deny(); // permission changes need a super admin: refused here
      }
      if (url.pathname === "/rest/v1/rpc/submit_membership_application") {
        if (!u) return send(401, { code: "42501", message: "not_authenticated" });
        if (u.rpcError) return send(400, { code: "22023", message: u.rpcError });
        if (u.app || created[u.id]) return send(400, { code: "23505", message: "application_exists" });
        // The real function (0002 revised) refuses until DOB, identification and photograph are on file.
        const st = (priv[u.id] ??= { dob: !!u.seedDobId, id: !!u.seedDobId, photo: !!u.seedFiles, idDoc: !!u.seedFiles });
        if (!(st && st.dob && st.id && st.photo)) return send(400, { code: "22023", message: "private_details_incomplete" });
        if (u.underAge) return send(400, { code: "22023", message: "under_minimum_age" }); // age is checked from the STORED date of birth
        created[u.id] = { status: "submitted", note: null };
        // A person who signed up during a test also appears in the staff queue (with their own email for the approval mail).
        if (lateUsers.has(email)) STAFF_APPS.push({ id: `app-late-${STAFF_APPS.length}`, owner: u.id, email, reference: "APP-2026-TEST0001", full_name: u.name, applicant_type: "farmer", requested_category: "kawaida", region: "Dar es Salaam", district: "Temeke", status: "submitted", created_at: "2026-12-09T09:00:00Z" });
        return send(200, "APP-2026-TEST0001");
      }
      if (url.pathname.startsWith("/rest/v1/rpc/") && u) {
        const fn = url.pathname.split("/").pop();
        if (fn === "get_my_member_access") {
          if (u.broken) return send(500, { code: "XX000", message: "synthetic failure" });
          const base = { member_number: u.number ?? "TDSP/0001/2026", approved_at: u.approved ?? "2026-11-20T09:00:00Z", applied_at: u.category === null ? null : "2026-11-18T09:00:00Z" };
          if (u.pkg) return send(200, { ...base, status: "active", category: u.pkg.category, package: u.pkg.category, billing_cycle: u.pkg.plan, valid_until: u.pkg.until, in_grace: false, lapsed: false, entitlements: [P] });
          if (isFree(u)) return send(200, { ...base, status: "free", category: null, package: u.lapsedPkg ?? null, billing_cycle: null, lapsed: Boolean(u.lapsedPkg), valid_until: u.lapsedUntil ?? null, selected_category: selection[u.id]?.category ?? null, selected_plan: selection[u.id]?.plan ?? null, in_grace: false, entitlements: [P] });
          if (ACCESS[email]) return send(200, { ...base, status: "active", ...ACCESS[email] });
          if (u.member) return send(200, { ...base, status: "active", category: u.category ?? null, entitlements: [P] });
          return send(200, { status: "none" });
        }
        if (fn === "get_approved_entitlement_matrix") {
          const a = ACCESS[email];
          if (!(u.member && (!a || a.status === "active"))) return send(400, { code: "42501", message: "not_a_member" });
          // A member with no ACCESS entry stands for "TDSP has approved nothing yet": the approved matrix is empty too.
          return send(200, a ? MATRIX : []);
        }
        if (["staff_list_applications", "admin_list_members", "admin_overview", "review_membership_application", "admin_set_membership_status", "admin_set_membership_category"].includes(fn)) {
          // Stand-in for the staff functions (0002/0008): permission, validation and own-record rules as in the real SQL. Not RLS.
          const a = JSON.parse(body || "{}");
          const can = (k) => Array.isArray(u.staff) && u.staff.includes(k);
          const deny = (m = "forbidden") => send(403, { code: "42501", message: m });
          const bad = (m) => send(400, { code: "22023", message: m });
          if (fn === "staff_list_applications") return can("applications") ? send(200, STAFF_APPS.filter((x) => !a.p_status || x.status === a.p_status)) : deny();
          if (fn === "admin_list_members") return can("members") ? send(200, STAFF_MEMBERS) : deny();
          if (fn === "admin_overview") return can("overview") ? send(200, { members_by_status: { active: STAFF_MEMBERS.length }, members_by_category: { hai: 1, unassigned: 1 }, applications_by_status: Object.fromEntries([...new Set(STAFF_APPS.map((x) => x.status))].map((s) => [s, STAFF_APPS.filter((x) => x.status === s).length])), requests_by_status: {} }) : deny();
          if (fn === "review_membership_application") {
            if (!can("applications")) return deny("not_authorised");
            if (!["approved", "needs_correction", "rejected"].includes(a.p_decision)) return bad("invalid_decision");
            if (a.p_decision !== "approved" && !String(a.p_note ?? "").trim()) return bad("note_required");
            const app = STAFF_APPS.find((x) => x.id === a.p_id);
            if (!app || app.status !== "submitted") return bad("not_reviewable");
            if (app.owner === u.id) return deny("own_application");
            app.status = a.p_decision;
            if (a.p_decision === "approved") { const n = `TDSP/${String(9000 + STAFF_MEMBERS.length)}/2026`; STAFF_MEMBERS.push({ membership_id: `m-${app.id}`, user_id: `u-${app.id}`, member_number: n, full_name: app.full_name, category: a.p_category ?? app.requested_category, status: "active", region: app.region, district: app.district, valid_until: null }); return send(200, n); }
            return send(200, null);
          }
          const m = STAFF_MEMBERS.find((x) => x.membership_id === a.p_membership_id);
          if (fn === "admin_set_membership_status") {
            if (!can("members")) return deny();
            if (!["active", "suspended", "ended"].includes(a.p_status)) return bad("invalid_status");
            if (!String(a.p_reason ?? "").trim()) return bad("reason_required");
            if (!m) return bad("not_found");
            m.status = a.p_status; return send(200, null);
          }
          if (!can("members")) return deny();
          if (!["kawaida", "hai", "premium"].includes(a.p_category)) return bad("invalid_category");
          if (!String(a.p_reason ?? "").trim()) return bad("reason_required");
          if (!m) return bad("not_found");
          m.category = a.p_category; return send(200, null);
        }
        if (fn.includes("service_request")) {
          if (u.reqMode === "missing") return send(404, { code: "PGRST202", message: "Could not find the function" });
          if (u.reqMode === "error") return send(500, { code: "XX000", message: "synthetic failure" });
          if (!u.member) return send(400, { code: "42501", message: "not_a_member" });
          const SEED = {
            "tdspdev+kawaida@gmail.com": [["training", "Usajili wa Mafunzo (kawaida)", "in_review", "Inapitiwa", "20"]],
            "tdspdev+hai@gmail.com": [
              ["membership", "Cheti cha Uanachama (hai)", "completed", "Imekamilika", "01"], ["training", "Mafunzo ya Hai A", "in_progress", null, "02"],
              ["other", "Msaada wa Kiufundi (hai)", "rejected", "Haikukidhi vigezo", "03"], ["training", "Mafunzo ya Hai B", "submitted", null, "04"],
              ["membership", "Uthibitisho wa Uanachama (hai)", "in_review", null, "05"], ["training", "Mafunzo ya Hai C", "completed", "Imekamilika", "06"],
              ["other", "Ushauri wa Hai", "in_progress", null, "07"],
            ],
          };
          const mine = seedReqs(u.id, SEED[email] ?? []);
          const args = body ? JSON.parse(body) : {};
          if (fn === "get_my_service_requests") return send(200, mine.map((x) => ({ ...x, description: undefined })).sort((a, b) => b.created_at.localeCompare(a.created_at)));
          if (fn === "get_my_service_request") return send(200, mine.filter((x) => x.id === args.p_id)); // someone else's id matches nothing
          if (fn === "submit_service_request") {
            log.push({ method: "RPC-BODY", table: fn, query: JSON.stringify(args), as: email });
            const have = (ACCESS[email]?.entitlements ?? [P]).map((e) => e.key);
            if (!have.includes(TYPE_KEY[args.p_service_type])) return send(400, { code: "42501", message: "not_entitled" });
            const n = mine.length + 1;
            mine.push(mkReq(u.id, n, args.p_service_type, args.p_subject, "submitted", null, "30"));
            return send(200, [{ id: mine[mine.length - 1].id, reference: mine[mine.length - 1].reference }]);
          }
        }
        if (fn.endsWith("notifications") || fn.includes("notification")) {
          if (u.notifMode === "missing") return send(404, { code: "PGRST202", message: "Could not find the function" });
          if (!(u.member || u.pkg || isFree(u))) return send(400, { code: "42501", message: "not_a_member" });
          if (u.notifMode === "error") return send(500, { code: "XX000", message: "synthetic failure" });
          const mine = (notifs[u.id] ??= []);
          const args = body ? JSON.parse(body) : {};
          const respond = (code, data) => (u.notifMode === "slow" && fn === "get_my_notifications" ? setTimeout(() => send(code, data), 1500) : send(code, data));
          if (fn === "get_my_notifications") {
            const f = args.p_filter ?? "all";
            const rows = mine.filter((n) => f === "all" || (f === "unread" ? n.read_at === null : n.read_at !== null)).sort((a, b) => b.created_at.localeCompare(a.created_at));
            return respond(200, rows.slice(args.p_offset ?? 0, (args.p_offset ?? 0) + (args.p_limit ?? 20)));
          }
          if (fn === "get_my_notification_counts") return respond(200, [{ total: mine.length, unread: mine.filter((n) => n.read_at === null).length }]);
          if (fn === "mark_my_notification_read") {
            log.push({ method: "RPC-BODY", table: fn, query: JSON.stringify(args), as: email });
            const n = mine.find((x) => x.id === args.p_id); // someone else's id matches nothing: nothing changes
            if (n && n.read_at === null) n.read_at = "2026-12-02T13:00:00Z";
            return send(204);
          }
          if (fn === "mark_all_my_notifications_read") {
            let c = 0; for (const n of mine) if (n.read_at === null) { n.read_at = "2026-12-02T13:00:00Z"; c += 1; }
            return send(200, c);
          }
        }
        if (fn.includes("business")) {
          // Migration 0017 stand-in (NO row level security here: isolation is proved by supabase/verification/0017_verify.sql on DEV, not by this fake).
          if (u.bizMode === "missing") return send(404, { code: "PGRST202", message: "Could not find the function" });
          if (u.bizMode === "error") return send(500, { code: "XX000", message: "synthetic failure" });
          if (!u.member) return send(400, { code: "42501", message: "not_a_member" });
          const mine = (biz[u.id] ??= seedBiz(email, u.id));
          const args = body ? JSON.parse(body) : {};
          const NUL = ["business_description", "business_type", "business_structure", "business_stage", "industry", "year_established", "registration_authority", "registration_number", "registration_date", "registration_note", "region_id", "district_id", "village_ward", "physical_address", "phone", "email", "website", "main_products", "target_customers", "number_of_employees", "value_chain_key", "challenges"];
          const fromData = (d) => Object.fromEntries(NUL.map((k) => [k, d[k] === undefined || d[k] === "" ? null : d[k]]));
          if (fn === "get_my_businesses") return send(200, mine.filter((b) => !args.p_id || b.id === args.p_id));
          if (fn === "save_my_business") {
            log.push({ method: "RPC-BODY", table: fn, query: JSON.stringify(args), as: email });
            const d = args.p_data ?? {};
            if (!String(d.business_name ?? "").trim()) return send(400, { code: "22023", message: "business_name_required" });
            if (d.phone && !/^\+255[0-9]{9}$/.test(d.phone)) return send(400, { code: "23514", message: "check constraint businesses_phone_check" });
            const clean = { business_name: String(d.business_name).trim(), registration_type: d.registration_type || "informal", ...fromData(d) };
            if (args.p_id === null || args.p_id === undefined) {
              const b = { id: `00000000-0000-4000-9100-${String(++bizSeq).padStart(12, "0")}`, ...clean, verification_status: "draft", member_feedback: null, submitted_at: null, reviewed_at: null, created_at: "2026-12-05T08:00:00Z", updated_at: "2026-12-05T08:00:00Z" };
              mine.push(b);
              return send(200, b.id);
            }
            const b = mine.find((x) => x.id === args.p_id); // someone else's id matches nothing
            if (!b) return send(400, { code: "P0002", message: "not_found" });
            if (["submitted", "under_review"].includes(b.verification_status)) return send(400, { code: "55006", message: "locked_under_review" });
            Object.assign(b, clean, { updated_at: "2026-12-05T09:00:00Z" });
            if (b.verification_status === "verified") Object.assign(b, { verification_status: "submitted", reviewed_at: null });
            return send(200, b.id);
          }
          if (fn === "submit_my_business") {
            log.push({ method: "RPC-BODY", table: fn, query: JSON.stringify(args), as: email });
            const b = mine.find((x) => x.id === args.p_id);
            if (!b) return send(400, { code: "P0002", message: "not_found" });
            if (!["draft", "requires_changes", "rejected"].includes(b.verification_status)) return send(400, { code: "55006", message: "not_submittable" });
            const need = ["business_type", "business_structure", "business_stage", "industry", "main_products", "physical_address"];
            if (need.some((k) => !b[k]) || (b.registration_type === "formal" && (!b.registration_authority || !b.registration_number))) return send(400, { code: "22023", message: "incomplete" });
            Object.assign(b, { verification_status: "submitted", submitted_at: "2026-12-05T10:00:00Z" });
            return send(204);
          }
        }
        const st = (priv[u.id] ??= { dob: !!u.seedDobId, id: !!u.seedDobId, photo: !!u.seedFiles, idDoc: !!u.seedFiles });
        const args = body ? JSON.parse(body) : {};
        if (fn === "get_my_private_status") return send(200, [{ has_date_of_birth: st.dob, has_identification: st.id, has_photo: st.photo }]);
        if (fn === "set_my_date_of_birth") { st.dob = true; return send(204); }
        if (fn === "set_my_identification") { st.id = true; return send(204); }
        if (fn === "get_my_id_document_status") return send(200, !!st.idDoc);
        if (fn === "register_my_id_document") { if (!String(args.p_path).startsWith(u.id + "/")) return send(400, { code: "22023", message: "invalid_id_document_path" }); st.idDoc = true; return send(204); }
        if (fn === "register_my_photo") { if (!String(args.p_path).startsWith(u.id + "/")) return send(400, { code: "22023", message: "invalid_photo_path" }); st.photo = true; return send(204); }
      }
      if (!u) return send(200, []);
      const table = url.pathname.slice(9);
      if (table === "profiles") {
        if (req.method === "PATCH") {
          try { const b = JSON.parse(body || "{}"); if ("avatar_path" in b) { if (b.avatar_path === null) delete avatarPath[u.id]; else avatarPath[u.id] = b.avatar_path; } } catch { /* ignore */ }
          return send(200, [{ id: u.id }]);
        }
        if (u.profile) return send(200, [{ gender: null, avatar_path: avatarPath[u.id] ?? null, email_verified_at: verifiedAt(email), ...u.profile }]);
        return send(200, [{ avatar_path: avatarPath[u.id] ?? null, email_verified_at: verifiedAt(email), full_name: u.name, phone: "+255700000000", gender: null, region: "Mkoa wa Majaribio", district: "Wilaya", ward: "Kata", village: null, occupation: null, participation_areas: [] }]);
      }
      if (table === "memberships") {
        if (u.broken) return send(500, { code: "XX000", message: "synthetic failure" });
        return send(200, u.member ? [{ member_number: u.number ?? "TDSP/0001/2026", approved_at: u.approved ?? "2026-11-20T09:00:00Z", application_id: "00000000-0000-4000-8000-0000000000a1" }] : []);
      }
      if (table === "membership_applications") {
        // The membership journey asks only for reviewed_at; Hai has one (synthetic), the others have none recorded.
        if (url.search.includes("reviewed_at")) return send(200, [{ reviewed_at: email === "tdspdev+hai@gmail.com" ? "2026-11-20T10:00:00Z" : null }]);
        // The status card asks for the reference; the member details ask for the category.
        if (url.search.includes("reference")) {
          const a = u.app ?? created[u.id];
          return send(200, a ? [{ reference: "APP-2026-TEST0001", status: a.status, review_note: a.note, created_at: "2026-11-18T09:00:00Z" }] : []);
        }
        return send(200, u.category ? [{ requested_category: u.category, created_at: "2026-11-18T09:00:00Z" }] : []);
      }
      send(200, []);
    });
  })
  .listen(54999);
