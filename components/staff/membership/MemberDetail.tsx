"use client";

import { useState } from "react";
import { CalendarDays, Landmark, MapPin, ReceiptText, ShieldCheck, UserRound } from "lucide-react";
import { shortDate } from "@/components/member/membership/format";
import { formatTzs } from "@/lib/funding/format";
import { CATEGORIES, MEMBER_STATUSES } from "@/lib/staff/config";
import type { AuditEntry, StaffMember, StaffPayment } from "@/lib/data/staff";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { PrivateDetails } from "../PrivateDetails";
import { ChangeForm } from "./MemberManage";
import styles from "./Membership.module.css";

type Dict = Dictionary["staff"]["membership"];
export type Loaded<T> = { state: "ok"; rows: T[] } | { state: "forbidden" } | { state: "error" };
type Props = { member: StaffMember; payments: Loaded<StaffPayment>; audit: Loaded<AuditEntry>; lang: Locale; d: Dict; privateDict: Dictionary["staff"]["panel"]["private"] };

const tone = (s: string) => (s === "active" || s === "verified" ? "ok" : s === "rejected" ? "bad" : s === "submitted" ? undefined : "grey");

/** Everything the database lets staff see about one member, plus the two audited change forms. Nothing here is invented: a value the database does not return is shown as "not available". */
export function MemberDetail({ member: m, payments, audit, lang, d, privateDict }: Props) {
  const u = d.ui;
  const [tab, setTab] = useState<"info" | "documents" | "payments" | "activity">("info");
  const [act, setAct] = useState<"status" | "category">("status");
  const nf = d.notProvided, na = u.notAvailable;
  const status = (v: string) => d.memberStatus[v as keyof typeof d.memberStatus] ?? v;
  const cat = (v: string | null) => (v ? d.categories[v as keyof typeof d.categories] ?? v : nf);
  const date = (iso: string | null) => (iso ? shortDate(lang, iso) : nf);
  const tabs = [["info", u.tabInfo], ["documents", u.tabDocuments], ["payments", u.tabPayments], ["activity", u.tabActivity]] as const;

  return (
    <div className={styles.mdGrid}>
      <div className={styles.mdMain}>
        <div className={styles.dtabs} role="tablist" aria-label={u.tabsLabelMember}>
          {tabs.map(([k, label]) => <button key={k} type="button" role="tab" id={`md-tab-${k}`} aria-selected={tab === k} aria-controls={`md-panel-${k}`} onClick={() => setTab(k)}>{label}</button>)}
        </div>
        <div role="tabpanel" id={`md-panel-${tab}`} aria-labelledby={`md-tab-${tab}`} style={{ display: "grid", gap: "var(--space-2)" }}>
          {tab === "info" && (
            <>
              <div className={`${styles.cards2} ${styles.two}`}>
                <section className={styles.card}>
                  <h3><UserRound size={18} aria-hidden="true" />{u.personalInfo}</h3>
                  <dl className={styles.kv}>
                    <dt>{u.name}</dt><dd>{m.fullName || nf}</dd>
                    <dt>{u.email}</dt><dd>{na}</dd>
                    <dt>{u.phone}</dt><dd>{na}</dd>
                    <dt>{u.dob}</dt><dd>{na}</dd>
                  </dl>
                  <p className={styles.muted} style={{ marginTop: 8 }}>{u.notAvailableNote}</p>
                </section>
                <section className={styles.card}>
                  <h3><ShieldCheck size={18} aria-hidden="true" />{u.membershipDetails}</h3>
                  <dl className={styles.kv}>
                    <dt>{u.memberNo2}</dt><dd>{m.memberNumber}</dd>
                    <dt>{d.cols.category}</dt><dd>{cat(m.category)}</dd>
                    <dt>{d.cols.status}</dt><dd><span className={styles.pill} data-tone={tone(m.status)}>{status(m.status)}</span></dd>
                    <dt>{u.validity}</dt><dd>{date(m.validUntil)}</dd>
                    <dt>{u.regDate}</dt><dd>{na}</dd>
                  </dl>
                </section>
              </div>
              <section className={styles.card}>
                <h3><MapPin size={18} aria-hidden="true" />{u.locationInfo}</h3>
                <dl className={styles.kv}>
                  <dt>{u.region}</dt><dd>{m.region || nf}</dd>
                  <dt>{u.district}</dt><dd>{m.district || nf}</dd>
                  <dt>{u.ward} / {u.village}</dt><dd>{na}</dd>
                </dl>
              </section>
            </>
          )}
          {tab === "documents" && (
            <section className={styles.card}>
              <h3>{u.docsMember}</h3>
              <p className={styles.muted}>{u.docsLead}</p>
              <PrivateDetails userId={m.userId} d={privateDict} />
            </section>
          )}
          {tab === "payments" && (
            <section className={styles.card}>
              <h3><ReceiptText size={18} aria-hidden="true" />{u.payTitle2}</h3>
              <p className={styles.muted}>{u.payNote}</p>
              {payments.state === "forbidden" ? <p className={styles.muted} role="status">{u.payForbidden}</p>
                : payments.state === "error" ? <p className={styles.msg} data-tone="bad" role="alert">{u.payError}</p>
                : payments.rows.length === 0 ? <p className={styles.muted} role="status">{u.payNone}</p>
                : (
                  <ul className={styles.records} style={{ marginTop: 10 }} aria-label={u.payTitle2}>
                    {payments.rows.map((p) => (
                      <li key={p.id} className={styles.record}>
                        <div className={styles.recordTop}><strong>{formatTzs(p.amount)}</strong><span className={styles.pill} data-tone={tone(p.status)}>{d.payment.statuses[p.status]}</span></div>
                        <ul className={styles.meta}>
                          <li><Landmark size={16} aria-hidden="true" />{u.payRef}: {p.reference || nf}</li>
                          <li><CalendarDays size={16} aria-hidden="true" />{u.payPaidOn}: {date(p.paidOn)}</li>
                          {p.category && <li><ShieldCheck size={16} aria-hidden="true" />{u.payKind}: {cat(p.category)}</li>}
                        </ul>
                      </li>
                    ))}
                  </ul>
                )}
            </section>
          )}
          {tab === "activity" && (
            <>
              <section className={styles.card}>
                <h3>{u.actDates}</h3>
                <dl className={styles.kv}><dt>{u.actValid}</dt><dd>{date(m.validUntil)}</dd></dl>
              </section>
              <section className={styles.card}>
                <h3>{u.actAudit}</h3>
                <p className={styles.muted}>{u.actAuditNote}</p>
                {audit.state === "forbidden" ? <p className={styles.muted} role="status">{u.actAuditForbidden}</p>
                  : audit.state === "error" ? <p className={styles.msg} data-tone="bad" role="alert">{u.actError}</p>
                  : audit.rows.length === 0 ? <p className={styles.muted} role="status">{u.actAuditEmpty}</p>
                  : (
                    <ol className={styles.timeline} style={{ marginTop: 10 }}>
                      {audit.rows.map((e) => (
                        <li key={e.id}><div><strong>{e.action.replace(/[._]/g, " ")}</strong><small>{shortDate(lang, e.createdAt)}{e.actor ? ` · ${u.actWho} ${e.actor}` : ""}</small></div></li>
                      ))}
                    </ol>
                  )}
              </section>
            </>
          )}
        </div>
      </div>

      <aside className={styles.decision} aria-label={u.actionsTitle}>
        <h3>{u.actionsTitle}</h3>
        <p className={styles.muted}>{u.actionsNote}</p>
        <div className={styles.dtabs} role="tablist" aria-label={u.manageTabs}>
          {(["status", "category"] as const).map((k) => <button key={k} type="button" role="tab" id={`md-act-${k}`} aria-selected={act === k} aria-controls={`md-act-panel-${k}`} onClick={() => setAct(k)}>{k === "status" ? u.tabStatus : u.tabCategory}</button>)}
        </div>
        <div role="tabpanel" id={`md-act-panel-${act}`} aria-labelledby={`md-act-${act}`}>
          {act === "status"
            ? <ChangeForm key="status" kind="status" m={m} d={d} current={m.status} options={MEMBER_STATUSES} label={status} onClose={() => setAct("status")} />
            : <ChangeForm key="category" kind="category" m={m} d={d} current={m.category} options={CATEGORIES} label={(v) => cat(v)} onClose={() => setAct("status")} />}
        </div>
      </aside>
    </div>
  );
}
