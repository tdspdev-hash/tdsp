"use client";

import { isOrganisationType } from "@/lib/validation/auth";
import { useEffect, useState } from "react";
import { MapPin, ReceiptText, UserRound, Users } from "lucide-react";
import { shortDate } from "@/components/member/membership/format";
import { createClient } from "@/lib/supabase/client";
import type { StaffApplication } from "@/lib/data/staff";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { ApplicationDecision } from "../ApplicationDecision";
import { OrganisationDetails } from "../OrganisationDetails";
import { PaymentReview } from "../PaymentReview";
import { PrivateDetails } from "../PrivateDetails";
import styles from "./Membership.module.css";

type Dict = Dictionary["staff"]["membership"];
/** The fields the database returns for one application (the same function the full page uses). */
type Detail = { userId: string; applicantTypeOther: string | null; ward: string | null; village: string | null; occupation: string | null; reviewNote: string | null; reviewedAt: string | null; status: string };
type Load = { state: "loading" } | { state: "ok"; detail: Detail } | { state: "missing" } | { state: "error" };
const str = (v: unknown) => (typeof v === "string" ? v : null);

/**
 * Review one application inside the review dialog. Everything shown comes from the database through the same permission-checked
 * functions as the full review page; documents and receipts are opened on request and logged by the database.
 */
export function ApplicationReview({ row, lang, d, privateDict, onClose }: { row: StaffApplication; lang: Locale; d: Dict; privateDict: Dictionary["staff"]["panel"]["private"]; onClose: () => void }) {
  const u = d.ui;
  const [tab, setTab] = useState<"details" | "documents" | "history">("details");
  const [load, setLoad] = useState<Load>({ state: "loading" });

  useEffect(() => {
    let live = true;
    createClient().rpc("staff_application_detail" as never, { p_id: row.id } as never).then(({ data, error }) => {
      if (!live) return;
      if (error) return setLoad({ state: ["PGRST202", "42883"].includes(error.code ?? "") ? "missing" : "error" });
      const x = (Array.isArray(data) ? data[0] : null) as Record<string, unknown> | null;
      if (!x) return setLoad({ state: "error" });
      setLoad({ state: "ok", detail: { userId: str(x.user_id) ?? "", applicantTypeOther: str(x.applicant_type_other), ward: str(x.ward), village: str(x.village), occupation: str(x.occupation), reviewNote: str(x.review_note), reviewedAt: str(x.reviewed_at), status: str(x.status) ?? row.status } });
    });
    return () => { live = false; };
  }, [row.id, row.status]);

  const det = load.state === "ok" ? load.detail : null;
  const status = det?.status ?? row.status;
  const decided = status !== "submitted";
  const nf = d.notProvided;
  const type = d.applicantTypes[row.applicantType as keyof typeof d.applicantTypes] ?? row.applicantType.charAt(0).toUpperCase() + row.applicantType.slice(1);
  const cat = row.requestedCategory ? d.categories[row.requestedCategory as keyof typeof d.categories] ?? row.requestedCategory : nf;
  const statusText = d.appStatus[status as keyof typeof d.appStatus] ?? status;
  const reviewedAt = det?.reviewedAt ?? row.reviewedAt;
  const tabs = [["details", u.tabDetails], ["documents", u.tabDocuments], ["history", u.tabHistory]] as const;

  return (
    <>
      <div className={styles.dtabs} role="tablist" aria-label={u.tabsLabel}>
        {tabs.map(([k, label]) => <button key={k} type="button" role="tab" id={`rv-tab-${k}`} aria-selected={tab === k} aria-controls={`rv-panel-${k}`} onClick={() => setTab(k)}>{label}</button>)}
      </div>
      {load.state === "error" && <p className={styles.msg} data-tone="bad" role="alert">{u.detailError}</p>}
      {load.state === "missing" && <p className={styles.muted} role="status">{u.detailMissing}</p>}
      <div className={decided ? styles.stack : styles.split}>
        <div role="tabpanel" id={`rv-panel-${tab}`} aria-labelledby={`rv-tab-${tab}`} style={{ display: "grid", gap: "var(--space-2)" }}>
          {tab === "details" && (
            <>
              <div className={`${styles.cards2} ${styles.two}`}>
                <section className={styles.card}>
                  <h3><UserRound size={18} aria-hidden="true" />{u.applicantInfo}</h3>
                  <dl className={styles.kv}>
                    <dt>{u.name}</dt><dd>{row.fullName || nf}</dd>
                    <dt>{u.applicantTypeLabel}</dt><dd>{type}{det?.applicantTypeOther ? ` (${det.applicantTypeOther})` : ""}</dd>
                    {det?.occupation && <><dt>{u.occupation}</dt><dd>{det.occupation}</dd></>}
                    <dt>{u.reference}</dt><dd>{row.reference}</dd>
                  </dl>
                  <p className={styles.muted} style={{ marginTop: 8 }}>{u.contactNote}</p>
                </section>
                <section className={styles.card}>
                  <h3><Users size={18} aria-hidden="true" />{u.membershipInfo}</h3>
                  <dl className={styles.kv}>
                    <dt>{d.cols.category}</dt><dd>{cat}</dd>
                    <dt>{u.appliedOn}</dt><dd>{shortDate(lang, row.createdAt)}</dd>
                    <dt>{d.cols.status}</dt><dd><span className={styles.pill} data-tone={status === "approved" ? "ok" : status === "rejected" ? "bad" : undefined}>{statusText}</span></dd>
                    {reviewedAt && <><dt>{d.reviewPage.reviewedOn}</dt><dd>{shortDate(lang, reviewedAt)}</dd></>}
                  </dl>
                </section>
              </div>
              <div className={`${styles.cards2} ${styles.two}`}>
                <section className={styles.card} style={decided ? { gridColumn: "1 / -1" } : undefined}>
                  <h3><MapPin size={18} aria-hidden="true" />{u.locationInfo}</h3>
                  <dl className={styles.kv}>
                    <dt>{u.place}</dt><dd>{[det?.village, det?.ward, row.district].filter(Boolean).join(", ") || nf}</dd>
                    <dt>{u.region}</dt><dd>{row.region || nf}</dd>
                  </dl>
                </section>
                {!decided && <section className={`${styles.card} ${styles.warn}`}>
                  <h3><ReceiptText size={18} aria-hidden="true" />{u.payTitle}</h3>
                  <p>{u.payWarn}</p>
                </section>}
              </div>
            </>
          )}
          {tab === "documents" && (
            <section className={styles.card}>
              <h3>{u.docsTitle}</h3>
              <p className={styles.muted}>{u.docsLead}</p>
              {det?.userId ? <PrivateDetails userId={det.userId} d={privateDict} /> : load.state === "loading" ? <div className={styles.skeleton} aria-label={u.loading} /> : <p className={styles.muted} role="status">{d.reviewPage.needsUpdate}</p>}
              {det?.userId && isOrganisationType(row.applicantType) && <OrganisationDetails userId={det.userId} />}
              {decided && (<>
                <h3 style={{ marginTop: 16 }}>{d.reviewPage.receipts}</h3>
                <PaymentReview applicationId={row.id} dict={d.payment} />
              </>)}
            </section>
          )}
          {tab === "history" && (
            <section className={styles.card}>
              <h3>{u.historyTitle}</h3>
              <ol className={styles.timeline}>
                <li><div><strong>{u.historySubmitted}</strong><small>{shortDate(lang, row.createdAt)}</small></div></li>
                {reviewedAt && <li><div><strong>{u.historyDecided.replace("{status}", statusText)}</strong><small>{shortDate(lang, reviewedAt)}</small>{det?.reviewNote && <p className={styles.muted}>{u.historyNote}: {det.reviewNote}</p>}</div></li>}
              </ol>
              <p className={styles.muted} style={{ marginTop: 12 }}>{u.historyLimit}</p>
            </section>
          )}
        </div>
        <ApplicationDecision id={row.id} requestedCategory={row.requestedCategory} d={d} decided={decided} onCancel={onClose} />
      </div>
    </>
  );
}
