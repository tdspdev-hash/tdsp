// Local stand-in for Supabase Auth and REST, for member-portal tests. Synthetic data only.
// It does NOT implement Row Level Security: it lets the tests check what the app asks for.
import http from "node:http";

const USERS = {
  "member@example.com": { id: "00000000-0000-4000-8000-000000000001", name: "Mwanachama Wa Majaribio", member: true, category: "hai" },
  "photofail@example.com": { id: "00000000-0000-4000-8000-00000000000a", name: "Picha Inashindwa", photoFail: true },
  "tdspdev+kawaida@gmail.com": { number: "TDSP/0001/2026", approved: "2026-11-20T09:00:00Z", id: "00000000-0000-4000-8000-0000000000c1", name: "Test Kawaida", profile: { full_name: "Test Kawaida", phone: "+255700000001", region: "Dar es Salaam", district: "Temeke", ward: "Mbagala", village: "Kilungule", occupation: "Mkulima", participation_areas: ["agriculture"] }, member: true, category: "kawaida" },
  "tdspdev+hai@gmail.com": { number: "TDSP/0002/2026", approved: "2026-11-21T09:00:00Z", id: "00000000-0000-4000-8000-0000000000c2", name: "Test Hai", profile: { full_name: "Test Hai", phone: "+255700000002", region: "Dar es Salaam", district: "Temeke", ward: "Mbagala", village: "Kilungule", occupation: "Mjasiriamali", participation_areas: ["business"] }, member: true, category: "hai" },
  "tdspdev+premium@gmail.com": { number: "TDSP/0003/2026", approved: "2026-11-22T09:00:00Z", id: "00000000-0000-4000-8000-0000000000c3", name: "Test Premium", profile: { full_name: "Test Premium", phone: "+255700000003", region: "Dar es Salaam", district: "Temeke", ward: "Mbagala", village: "Kilungule", occupation: "Mkulima", participation_areas: ["agriculture"] }, member: true, category: "premium" },
  "notiferr@example.com": { id: "00000000-0000-4000-8000-0000000000d1", name: "Arifa Hitilafu", member: true, category: "kawaida", notifMode: "error" },
  "notifslow@example.com": { id: "00000000-0000-4000-8000-0000000000d2", name: "Arifa Polepole", member: true, category: "kawaida", notifMode: "slow" },
  "notifnone@example.com": { id: "00000000-0000-4000-8000-0000000000d3", name: "Arifa Hazipo", member: true, category: "kawaida", notifMode: "missing" },
  "notifmark@example.com": { id: "00000000-0000-4000-8000-0000000000d5", name: "Arifa Weka Moja", member: true, category: "kawaida" },
  "notifall@example.com": { id: "00000000-0000-4000-8000-0000000000d6", name: "Arifa Weka Zote", member: true, category: "kawaida" },
  "notifmany@example.com": { id: "00000000-0000-4000-8000-0000000000d4", name: "Arifa Nyingi", member: true, category: "kawaida" },
  "expired@example.com": { id: "00000000-0000-4000-8000-0000000000c4", name: "Muda Umeisha", member: true, category: "hai" },
  "suspended@example.com": { id: "00000000-0000-4000-8000-0000000000c5", name: "Amesimamishwa", member: true, category: "hai" },
  "minor@example.com": { id: "00000000-0000-4000-8000-00000000000b", name: "Mdogo Wa Majaribio", underAge: true },
  "applicant@example.com": { id: "00000000-0000-4000-8000-000000000002", name: "Mwombaji Wa Majaribio" },
  "broken@example.com": { id: "00000000-0000-4000-8000-000000000003", name: "Hitilafu Wa Majaribio", broken: true },
  "sparse@example.com": { id: "00000000-0000-4000-8000-000000000004", name: "Pungufu Wa Majaribio", member: true, category: null },
  "newapp@example.com": { id: "00000000-0000-4000-8000-000000000009", name: "Mwombaji Mpya" },
  "pending@example.com": { id: "00000000-0000-4000-8000-000000000005", name: "Anasubiri Wa Majaribio", app: { status: "submitted", note: null } },
  "correction@example.com": { id: "00000000-0000-4000-8000-000000000006", name: "Marekebisho Wa Majaribio", app: { status: "needs_correction", note: "Tafadhali sahihisha kata yako." } },
  "rejected@example.com": { id: "00000000-0000-4000-8000-000000000007", name: "Amekataliwa Wa Majaribio", app: { status: "rejected", note: "Maelezo ya majaribio ya kukataliwa." } },
  "incomplete@example.com": { id: "00000000-0000-4000-8000-000000000008", name: "Pungufu Profaili", rpcError: "profile_incomplete" },
};
// Stand-in for get_my_member_access (migration 0005): what the SERVER would return per user. Not RLS, not the real SQL.
const P = { key: "member.profile", access: "unlimited" };
const ACCESS = {
  "tdspdev+kawaida@gmail.com": { status: "active", category: "kawaida", entitlements: [P, { key: "member.training.general", access: "limited", usage_limit: null, limit_period: null }] },
  "tdspdev+hai@gmail.com": { status: "active", category: "hai", entitlements: [P, { key: "member.training.general", access: "limited", usage_limit: null, limit_period: null }, { key: "member.professional_advice", access: "unlimited" }] },
  "tdspdev+premium@gmail.com": { status: "active", category: "premium", entitlements: [P, { key: "member.training.general", access: "unlimited" }, { key: "member.professional_advice", access: "unlimited" }, { key: "member.premium_services", access: "unlimited" }] },
  "expired@example.com": { status: "expired", category: "hai", valid_until: "2026-01-01" },
  "suspended@example.com": { status: "suspended", category: "hai" },
};
const MATRIX = [
  { category: "kawaida", entitlement_key: "member.training.general", access: "limited", usage_limit: null, limit_period: null },
  { category: "hai", entitlement_key: "member.professional_advice", access: "unlimited", usage_limit: null, limit_period: null },
  { category: "premium", entitlement_key: "member.training.general", access: "unlimited", usage_limit: null, limit_period: null },
  { category: "premium", entitlement_key: "member.premium_services", access: "unlimited", usage_limit: null, limit_period: null },
];
// Mutable state: applications created through the faked submit function. POST /reset clears it.
const created = {};
// Applicant private details (stand-in for migration 0003): only flags, never values. POST /reset clears it.
const priv = {};
// Stand-in for migration 0006 (member_notifications). Synthetic rows only. NOT RLS: the stand-in just filters by the caller.
const notifs = {};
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
const tokenFor = (email) => `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: USERS[email].id, email, role: "authenticated", aud: "authenticated", exp })}.c2ln`;
const userFor = (email) => ({ id: USERS[email].id, email, aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" });
const emailOf = (req) => {
  const token = (req.headers.authorization || "").replace("Bearer ", "");
  return Object.keys(USERS).find((email) => tokenFor(email) === token);
};
const log = [];
seedPriv();
seedNotifs();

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
      if (url.pathname === "/reset") {
        for (const k of Object.keys(created)) delete created[k];
        for (const k of Object.keys(priv)) delete priv[k];
        seedPriv();
        seedNotifs();
        log.length = 0;
        return send(200, { ok: true });
      }
      if (url.pathname === "/auth/v1/signup") {
        const b = JSON.parse(body || "{}");
        log.push({ method: "POST", table: "auth/signup", query: "", as: null, body: { email: b.email, data: b.data, hasPassword: Boolean(b.password) } });
        // Email confirmation ON: a user, no session. A known address answers with no identities.
        const known = Boolean(USERS[b.email]);
        return send(200, { id: "00000000-0000-4000-8000-0000000000ff", aud: "authenticated", role: "", email: b.email, identities: known ? [] : [{ id: "x" }], user_metadata: b.data ?? {}, app_metadata: {}, created_at: "2026-01-01T00:00:00Z" });
      }
      if (url.pathname === "/auth/v1/token") {
        const email = JSON.parse(body || "{}").email;
        if (!USERS[email]) return send(400, { code: "invalid_credentials", message: "Invalid login credentials" });
        return send(200, { access_token: tokenFor(email), token_type: "bearer", expires_in: 3600, expires_at: exp, refresh_token: "r", user: userFor(email) });
      }
      const email = emailOf(req);
      if (url.pathname === "/auth/v1/logout") return send(204);
      if (url.pathname === "/auth/v1/user") return email ? send(200, userFor(email)) : send(401, { message: "no session" });
      if (url.pathname.startsWith("/storage/v1/")) {
        log.push({ method: req.method, table: url.pathname, query: url.search, as: email ?? null, bytes: body.length });
        if (!email) return send(401, { message: "no session" });
        if (req.method === "POST" && url.pathname.startsWith("/storage/v1/object/applicant-photos/")) {
          if (USERS[email].photoFail) return send(500, { message: "synthetic storage failure" });
          return send(200, { Key: url.pathname.replace("/storage/v1/object/", "") });
        }
        return send(404, { message: "not faked" });
      }
      if (!url.pathname.startsWith("/rest/v1/")) return send(404, { message: "not faked" });

      log.push({ method: req.method, table: url.pathname.slice(9), query: url.search, as: email ?? null });
      const u = USERS[email];
      if (url.pathname === "/rest/v1/rpc/submit_membership_application") {
        if (!u) return send(401, { code: "42501", message: "not_authenticated" });
        if (u.rpcError) return send(400, { code: "22023", message: u.rpcError });
        if (u.app || created[u.id]) return send(400, { code: "23505", message: "application_exists" });
        // The real function (0002 revised) refuses until DOB, identification and photograph are on file.
        const st = priv[u.id];
        if (!(st && st.dob && st.id && st.photo)) return send(400, { code: "22023", message: "private_details_incomplete" });
        if (u.underAge) return send(400, { code: "22023", message: "under_minimum_age" }); // age is checked from the STORED date of birth
        created[u.id] = { status: "submitted", note: null };
        return send(200, "APP-2026-TEST0001");
      }
      if (url.pathname.startsWith("/rest/v1/rpc/") && u) {
        const fn = url.pathname.split("/").pop();
        if (fn === "get_my_member_access") {
          if (u.broken) return send(500, { code: "XX000", message: "synthetic failure" });
          const base = { member_number: u.number ?? "TDSP/0001/2026", approved_at: u.approved ?? "2026-11-20T09:00:00Z", applied_at: u.category === null ? null : "2026-11-18T09:00:00Z" };
          if (ACCESS[email]) return send(200, { ...base, ...ACCESS[email] });
          if (u.member) return send(200, { ...base, status: "active", category: u.category ?? null, entitlements: [P] });
          return send(200, { status: "none" });
        }
        if (fn === "get_approved_entitlement_matrix") {
          const a = ACCESS[email];
          if (!(u.member && (!a || a.status === "active"))) return send(400, { code: "42501", message: "not_a_member" });
          // A member with no ACCESS entry stands for "TDSP has approved nothing yet": the approved matrix is empty too.
          return send(200, a ? MATRIX : []);
        }
        if (fn.endsWith("notifications") || fn.includes("notification")) {
          if (u.notifMode === "missing") return send(404, { code: "PGRST202", message: "Could not find the function" });
          if (!u.member) return send(400, { code: "42501", message: "not_a_member" });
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
        const st = (priv[u.id] ??= { dob: false, id: false, photo: false });
        const args = body ? JSON.parse(body) : {};
        if (fn === "get_my_private_status") return send(200, [{ has_date_of_birth: st.dob, has_identification: st.id, has_photo: st.photo }]);
        if (fn === "set_my_date_of_birth") { st.dob = true; return send(204); }
        if (fn === "set_my_identification") { st.id = true; return send(204); }
        if (fn === "register_my_photo") { if (!String(args.p_path).startsWith(u.id + "/")) return send(400, { code: "22023", message: "invalid_photo_path" }); st.photo = true; return send(204); }
      }
      if (!u) return send(200, []);
      const table = url.pathname.slice(9);
      if (table === "profiles") {
        if (req.method === "PATCH") return send(200, [{ id: u.id }]);
        if (u.profile) return send(200, [{ gender: null, ...u.profile }]);
        return send(200, [{ full_name: u.name, phone: "+255700000000", gender: null, region: "Mkoa wa Majaribio", district: "Wilaya", ward: "Kata", village: null, occupation: null, participation_areas: [] }]);
      }
      if (table === "memberships") {
        if (u.broken) return send(500, { code: "XX000", message: "synthetic failure" });
        return send(200, u.member ? [{ member_number: u.number ?? "TDSP/0001/2026", approved_at: u.approved ?? "2026-11-20T09:00:00Z", application_id: "00000000-0000-4000-8000-0000000000a1" }] : []);
      }
      if (table === "membership_applications") {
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
