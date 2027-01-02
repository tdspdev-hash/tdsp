"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, Check, ChevronLeft, ChevronRight, Eye, MapPin, Plus, Search, UserRound } from "lucide-react";
import { deletePersonAction } from "@/app/actions/members";
import { RegisterPersonForm } from "@/components/agent/RegisterPersonForm";
import { AdminConfirmDialog } from "./ConfirmDialog";
import { AdminModal } from "./Modal";
import staff from "./Staff.module.css";
import { shortDate } from "@/components/member/membership/format";
import { APPLICATION_STATUSES, CATEGORIES, MEMBER_STATUSES, staffPath } from "@/lib/staff/config";
import type { StaffApplication, StaffMember } from "@/lib/data/staff";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import type { Locale } from "@/lib/i18n/config";
import { ApplicationReview } from "./membership/ApplicationReview";
import { MemberManage } from "./membership/MemberManage";
import { Sheet } from "./membership/Sheet";
import { MoreMenu } from "./preview/DataList";
import styles from "./membership/Membership.module.css";

type Dict = Dictionary["staff"]["membership"];
type Props = { privateDict: Dictionary["staff"]["panel"]["private"]; lang: Locale; dict: Dict; tab: "applications" | "members"; applications: StaffApplication[] | null; members: StaffMember[] | null; /** Set for administrators only: shows Add member and Delete. */ admin?: Pick<Dictionary, "join" | "form" | "agent"> };
export type Result = { tone: "ok" | "bad"; text: string } | null;

const tone = (s: string) => (s === "approved" || s === "active" ? "ok" : s === "rejected" ? "bad" : s === "ended" || s === "suspended" ? "grey" : undefined);

/** Maps a database error to translated text. Nothing is shown as saved unless the call succeeded. */
export function failure(d: Dict, code: string | undefined, message: string | undefined): string {
  const m = message ?? "";
  if (code === "42501") return m.includes("own_") ? d.errors.ownRecord : d.errors.forbidden;
  if (m.includes("payment_not_verified")) return d.errors.paymentNotVerified;
  if (m.includes("payment_missing")) return d.errors.paymentMissing;
  if (m.includes("note_required")) return d.errors.noteRequired;
  if (m.includes("reason_required")) return d.errors.reasonRequired;
  if (m.includes("not_reviewable") || m.includes("not_found")) return d.errors.notReviewable;
  if (m.includes("category")) return d.errors.category;
  if (code === "23505") return d.errors.alreadyMember;
  return d.errors.generic;
}

const norm = (v: string | null | undefined) => (v ?? "").toLowerCase();
const place = (district: string | null, region: string | null, fallback: string) => [district, region].filter(Boolean).join(", ") || fallback;

export function MembershipView({ lang, dict: d, tab, applications, members, privateDict, admin }: Props) {
  const router = useRouter();
  const u = d.ui;
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [category, setCategory] = useState("all");
  const [type, setType] = useState("all");
  const [where, setWhere] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(10);
  const [open, setOpen] = useState<{ kind: "app" | "member"; id: string } | null>(null);

  const [adding, setAdding] = useState(false);
  const [doomed, setDoomed] = useState<{ id: string; name: string } | null>(null);
  const [notice, setNotice] = useState<Result>(null);

  const remove = async () => {
    if (!doomed) return;
    const { id } = doomed;
    setDoomed(null);
    setNotice(null);
    const result = await deletePersonAction(id).catch(() => "failed" as const);
    setNotice({ tone: result === "ok" ? "ok" : "bad", text: d.remove.results[result] });
    router.refresh();
  };
  const removeItems = (id: string, name: string | null) => (admin ? [{ label: d.remove.action, onClick: () => setDoomed({ id, name: name || d.notProvided }) }] : []);

  const isApps = tab === "applications";
  const list = isApps ? applications : members;
  const q = query.trim().toLowerCase();
  const rows = useMemo(() => {
    if (isApps) {
      return (applications ?? []).filter((a) => (status === "all" || a.status === status) && (category === "all" || a.requestedCategory === category) && (type === "all" || a.applicantType === type)
        && (!from || a.createdAt.slice(0, 10) >= from) && (!to || a.createdAt.slice(0, 10) <= to) && (!q || norm(a.fullName).includes(q) || norm(a.reference).includes(q)));
    }
    return (members ?? []).filter((m) => (status === "all" || m.status === status) && (category === "all" || m.category === category) && (where === "all" || m.district === where)
      && (!q || norm(m.fullName).includes(q) || norm(m.memberNumber).includes(q)));
  }, [isApps, applications, members, status, category, type, where, from, to, q]);
  const types = useMemo(() => [...new Set((applications ?? []).map((a) => a.applicantType).filter(Boolean))].sort(), [applications]);
  const districts = useMemo(() => [...new Set((members ?? []).map((m) => m.district).filter((x): x is string => !!x))].sort(), [members]);

  if (list === null) return <p className={styles.empty} role="alert">{d.forbidden}</p>;

  const pages = Math.max(1, Math.ceil(rows.length / size));
  const cur = Math.min(page, pages - 1);
  const slice = rows.slice(cur * size, cur * size + size);
  const filtering = status !== "all" || category !== "all" || type !== "all" || where !== "all" || from !== "" || to !== "" || q !== "";
  const label = (s: string) => (isApps ? d.appStatus[s as keyof typeof d.appStatus] : d.memberStatus[s as keyof typeof d.memberStatus]) ?? s;
  const cat = (c: string | null) => (c ? d.categories[c as keyof typeof d.categories] ?? c : d.notProvided);
  const date = (iso: string | null) => (iso ? shortDate(lang, iso) : d.notProvided);
  const typeLabel = (t: string) => d.applicantTypes[t as keyof typeof d.applicantTypes] ?? t.charAt(0).toUpperCase() + t.slice(1);
  const reset = () => { setQuery(""); setStatus("all"); setCategory("all"); setType("all"); setWhere("all"); setFrom(""); setTo(""); setPage(0); };
  const on = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPage(0); };

  const openApp = open?.kind === "app" ? (applications ?? []).find((a) => a.id === open.id) : undefined;
  const openMember = open?.kind === "member" ? (members ?? []).find((m) => m.membershipId === open.id) : undefined;
  const fullPage = (id: string) => router.push(`${staffPath(lang, "membership")}/${id}`);

  const pill = (s: string) => <span className={styles.pill} data-tone={tone(s)}>{label(s)}</span>;
  const appAction = (a: StaffApplication) => (a.status === "submitted"
    ? <button type="button" className={`${styles.act} ${styles.primary}`} onClick={() => setOpen({ kind: "app", id: a.id })}>{d.review}</button>
    : <button type="button" className={styles.act} onClick={() => setOpen({ kind: "app", id: a.id })}><Eye size={16} aria-hidden="true" />{u.view}</button>);
  const memAction = (m: StaffMember) => <button type="button" className={styles.act} onClick={() => setOpen({ kind: "member", id: m.membershipId })}>{d.manage}</button>;

  return (
    <>
      {notice && <p role="status" className={staff.msg} data-tone={notice.tone}>{notice.text}</p>}
      {admin && (
        <div className={staff.toolbar}>
          <button type="button" className={`${staff.btn} ${staff.btnPrimary}`} onClick={() => setAdding(true)}><Plus size={18} aria-hidden="true" /> {d.add.button}</button>
        </div>
      )}
      <form className={`${styles.toolbar} ${isApps ? "" : styles.members}`} role="search" aria-label={d.searchLabel} onSubmit={(e) => e.preventDefault()}>
        <label className={styles.search}><span className="sr-only" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>{d.searchLabel}</span>
          <Search size={18} aria-hidden="true" />
          <input type="search" value={query} onChange={(e) => on(setQuery)(e.target.value)} placeholder={isApps ? u.searchApps : u.searchMembers} />
        </label>
        {isApps && <label>{u.applicantType}<select value={type} onChange={(e) => on(setType)(e.target.value)}><option value="all">{d.all}</option>{types.map((t) => <option key={t} value={t}>{typeLabel(t)}</option>)}</select></label>}
        <label>{u.category}<select value={category} onChange={(e) => on(setCategory)(e.target.value)}><option value="all">{d.all}</option>{CATEGORIES.map((c) => <option key={c} value={c}>{cat(c)}</option>)}</select></label>
        <label>{u.status}<select value={status} onChange={(e) => on(setStatus)(e.target.value)}><option value="all">{d.all}</option>{(isApps ? APPLICATION_STATUSES : MEMBER_STATUSES).map((s) => <option key={s} value={s}>{label(s)}</option>)}</select></label>
        {!isApps && <label>{u.location}<select value={where} onChange={(e) => on(setWhere)(e.target.value)}><option value="all">{d.all}</option>{districts.map((x) => <option key={x} value={x}>{x}</option>)}</select></label>}
        {isApps && (
          <div className={styles.dates}>
            <label>{u.dateFrom}<input type="date" value={from} max={to || undefined} onChange={(e) => on(setFrom)(e.target.value)} /></label>
            <label>{u.dateTo}<input type="date" value={to} min={from || undefined} onChange={(e) => on(setTo)(e.target.value)} /></label>
          </div>
        )}
        <button type="button" className={styles.reset} disabled={!filtering} onClick={reset}>{u.reset}</button>
      </form>

      <p className={styles.summary} aria-live="polite">
        {rows.length === 0 ? d.summary.replace("{n}", "0").replace("{total}", String(list.length)) : u.showing.replace("{from}", String(cur * size + 1)).replace("{to}", String(cur * size + slice.length)).replace("{total}", String(rows.length)).replace("{noun}", isApps ? u.nounApps : u.nounMembers)}
      </p>

      {rows.length === 0 ? (
        <div className={styles.empty}><strong>{list.length === 0 ? (isApps ? d.emptyApps : d.emptyMembers) : u.noMatch}</strong>{list.length > 0 && <span>{u.noMatchHint}</span>}</div>
      ) : (
        <>
          <div className={styles.tableCard}>
            <table className={styles.table} aria-label={d.listLabel}>
              <thead>{isApps
                ? <tr><th scope="col">{u.colApplication}</th><th scope="col">{u.colApplicant}</th><th scope="col">{d.cols.category}</th><th scope="col">{u.colLocation}</th><th scope="col">{u.colSubmitted}</th><th scope="col">{d.cols.status}</th><th scope="col">{d.cols.action}</th></tr>
                : <tr><th scope="col">{d.cols.number}</th><th scope="col">{d.cols.name}</th><th scope="col">{d.cols.category}</th><th scope="col">{u.colLocation}</th><th scope="col">{d.cols.until}</th><th scope="col">{d.cols.status}</th><th scope="col">{d.cols.action}</th></tr>}</thead>
              <tbody>
                {isApps && (slice as StaffApplication[]).map((a) => (
                  <tr key={a.id}>
                    <td className={styles.ref}>{a.reference}</td>
                    <td><div className={styles.who}><span className={styles.avatar} aria-hidden="true"><UserRound size={18} /></span><div><strong>{a.fullName || d.notProvided}</strong><small>{typeLabel(a.applicantType)}</small></div></div></td>
                    <td>{cat(a.requestedCategory)}</td>
                    <td>{place(a.district, a.region, d.notProvided)}</td>
                    <td style={{ whiteSpace: "nowrap" }}>{date(a.createdAt)}</td>
                    <td>{pill(a.status)}</td>
                    <td><div className={styles.actions}>{appAction(a)}<MoreMenu label={u.more} items={[{ label: u.view, onClick: () => setOpen({ kind: "app", id: a.id }) }, { label: u.fullPage, onClick: () => fullPage(a.id) }, ...removeItems(a.id, a.fullName)]} /></div></td>
                  </tr>
                ))}
                {!isApps && (slice as StaffMember[]).map((m) => (
                  <tr key={m.membershipId}>
                    <td className={styles.ref}>{m.memberNumber}</td>
                    <td><div className={styles.who}><span className={styles.avatar} aria-hidden="true"><UserRound size={18} /></span><strong>{m.fullName || d.notProvided}</strong></div></td>
                    <td>{cat(m.category)}</td>
                    <td>{place(m.district, m.region, d.notProvided)}</td>
                    <td style={{ whiteSpace: "nowrap" }}>{date(m.validUntil)}</td>
                    <td>{pill(m.status)}</td>
                    <td><div className={styles.actions}>{memAction(m)}<MoreMenu label={u.more} items={[{ label: d.manage, onClick: () => setOpen({ kind: "member", id: m.membershipId }) }, { label: u.openDetails, onClick: () => router.push(`${staffPath(lang, "membership")}/member/${m.membershipId}`) }, ...removeItems(m.membershipId, m.fullName)]} /></div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className={styles.records} aria-label={d.listLabel}>
            {isApps && (slice as StaffApplication[]).map((a) => (
              <li key={a.id} className={styles.record}>
                <div className={styles.recordTop}><span className={styles.ref}>{a.reference}</span>{pill(a.status)}</div>
                <h3>{a.fullName || d.notProvided}</h3>
                <ul className={styles.meta}>
                  <li><UserRound size={16} aria-hidden="true" />{typeLabel(a.applicantType)} · {cat(a.requestedCategory)}</li>
                  <li><CalendarDays size={16} aria-hidden="true" />{date(a.createdAt)}</li>
                  <li><MapPin size={16} aria-hidden="true" />{place(a.district, a.region, d.notProvided)}</li>
                </ul>
                {admin && <MoreMenu label={u.more} items={removeItems(a.id, a.fullName)} />}
                <div className={styles.recordActions}>
                  {a.status === "submitted"
                    ? <><button type="button" className={`${styles.act} ${styles.primary}`} onClick={() => setOpen({ kind: "app", id: a.id })}><Check size={16} aria-hidden="true" />{d.review}</button><button type="button" className={styles.act} onClick={() => setOpen({ kind: "app", id: a.id })}><Eye size={16} aria-hidden="true" />{u.view}</button></>
                    : <button type="button" className={styles.act} style={{ gridColumn: "1 / -1" }} onClick={() => setOpen({ kind: "app", id: a.id })}><Eye size={16} aria-hidden="true" />{u.view}</button>}
                </div>
              </li>
            ))}
            {!isApps && (slice as StaffMember[]).map((m) => (
              <li key={m.membershipId} className={styles.record}>
                <div className={styles.recordTop}><span className={styles.ref}>{m.memberNumber}</span>{pill(m.status)}</div>
                <h3>{m.fullName || d.notProvided}</h3>
                <ul className={styles.meta}>
                  <li><UserRound size={16} aria-hidden="true" />{cat(m.category)}</li>
                  <li><CalendarDays size={16} aria-hidden="true" />{d.cols.until}: {date(m.validUntil)}</li>
                  <li><MapPin size={16} aria-hidden="true" />{place(m.district, m.region, d.notProvided)}</li>
                </ul>
                {admin && <MoreMenu label={u.more} items={removeItems(m.membershipId, m.fullName)} />}
                <div className={styles.recordActions}><button type="button" className={`${styles.act} ${styles.primary}`} onClick={() => setOpen({ kind: "member", id: m.membershipId })}>{d.manage}</button><button type="button" className={styles.act} onClick={() => router.push(`${staffPath(lang, "membership")}/member/${m.membershipId}`)}>{u.openDetails}</button></div>
              </li>
            ))}
          </ul>

          <div className={styles.pager}>
            <label style={{ display: "flex", alignItems: "center", gap: 8 }}>{u.rows}
              <select value={size} onChange={(e) => { setSize(Number(e.target.value)); setPage(0); }}>{[10, 25, 50].map((n) => <option key={n} value={n}>{n}</option>)}</select>
            </label>
            <div>
              <button type="button" aria-label={u.prev} disabled={cur === 0} onClick={() => setPage(cur - 1)}><ChevronLeft size={18} aria-hidden="true" /></button>
              <span className={styles.current} aria-label={u.page.replace("{n}", String(cur + 1)).replace("{total}", String(pages))}>{cur + 1}</span>
              <button type="button" aria-label={u.next} disabled={cur >= pages - 1} onClick={() => setPage(cur + 1)}><ChevronRight size={18} aria-hidden="true" /></button>
            </div>
          </div>
        </>
      )}

      <AdminConfirmDialog open={!!doomed} title={d.remove.title.replace("{name}", doomed?.name ?? "")} text={d.remove.text} yes={d.remove.yes} no={d.remove.no} onYes={() => void remove()} onNo={() => setDoomed(null)} />
      {admin && (
        <AdminModal open={adding} title={d.add.button} closeLabel={d.close} onClose={() => { setAdding(false); router.refresh(); }}>
          <RegisterPersonForm lang={lang} dict={admin} staff={d.add} />
        </AdminModal>
      )}
      <Sheet open={!!openApp} wide title={u.drawerTitle} subtitle={openApp ? `${openApp.fullName || d.notProvided} · ${openApp.reference}` : undefined} closeLabel={d.close} onClose={() => setOpen(null)}>
        {openApp && <ApplicationReview key={openApp.id} row={openApp} lang={lang} d={d} privateDict={privateDict} onClose={() => setOpen(null)} />}
      </Sheet>
      <Sheet open={!!openMember} title={u.manageTitle} closeLabel={d.close} onClose={() => setOpen(null)}>
        {openMember && <MemberManage key={openMember.membershipId} m={openMember} d={d} privateDict={privateDict} place={place(openMember.district, openMember.region, d.notProvided)} until={date(openMember.validUntil)} onClose={() => setOpen(null)} />}
      </Sheet>
    </>
  );
}
