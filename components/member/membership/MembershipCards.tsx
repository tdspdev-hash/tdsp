import { Check, CircleCheck, FileText, Gift, History, Info, Route, Sprout, Wallet, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { accessLabel, nameOf } from "@/components/member/ServicesPanel";
import type { MembershipState } from "@/lib/data/membership";
import type { JourneyStep } from "@/lib/data/membership-journey";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { siteConfig } from "@/lib/site-config";
import type { DemoMembershipDoc } from "@/lib/demo-data/membership";
import { DemoDocuments } from "./DemoDocuments";
import { shortDate } from "./format";
import styles from "./Membership.module.css";

type Active = Extract<MembershipState, { kind: "active" }>;
type Dict = Dictionary["portal"];

function Card({ id, title, Icon, children, className }: { id?: string; title: string; Icon: LucideIcon; children: ReactNode; className?: string }) {
  const hid = id ? `${id}-h` : undefined;
  return (
    <section id={id} className={`${styles.card} ${className ?? ""}`} aria-labelledby={hid}>
      <h2 id={hid}><Icon size={26} aria-hidden="true" />{title}</h2>
      <div className={styles.cardBody}>{children}</div>
    </section>
  );
}
const Empty = ({ children }: { children: ReactNode }) => <p role="status" className={styles.empty}>{children}</p>;

export function InfoCard({ lang, membership, location, dict }: { lang: Locale; membership: Active; location: string | null; dict: Dict }) {
  const p = dict.membershipPage;
  const none = <span aria-label={dict.notRecorded}>—</span>;
  const category = membership.category ? dict.dash.categoryNames[membership.category] : null;
  const rows: [string, ReactNode][] = [
    [p.fields.number, <span key="n" className={styles.nowrap}>{membership.memberNumber || none}</span>],
    [p.fields.category, category ? <span key="c" className={styles.pill}>{category}</span> : none],
    [p.fields.status, <span key="s" className={`${styles.pill} ${styles.pillOn}`}><CircleCheck size={14} aria-hidden="true" />{p.statusActive}</span>],
    [p.fields.joined, membership.approvedAt ? shortDate(lang, membership.approvedAt) : none],
    [p.fields.expiry, membership.validUntil ? shortDate(lang, membership.validUntil) : none],
    [p.fields.location, location || none],
  ];
  return (
    <Card id="mp-overview" title={p.infoTitle} Icon={Info}>
      <dl className={styles.rows}>
        {rows.map(([label, value]) => (
          <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
        ))}
      </dl>
    </Card>
  );
}

/** Only entitlements the server returns for this member's own approved category. Nothing is assumed or copied from a design. */
export function BenefitsCard({ membership, dict }: { membership: Active; dict: Dict }) {
  const p = dict.membershipPage;
  const benefits = membership.entitlements.filter((e) => e.key !== "member.profile");
  const category = membership.category ? dict.dash.categoryNames[membership.category] : "";
  return (
    <Card id="mp-benefits" title={category ? p.benefitsTitle.replace("{category}", category) : dict.access.title} Icon={Gift}>
      {benefits.length === 0 ? (
        <Empty>{p.benefitsEmpty}</Empty>
      ) : (
        <ul className={styles.benefits}>
          {benefits.map((e) => (
            <li key={e.key}>
              <CircleCheck size={22} aria-hidden="true" />
              <span>{nameOf(dict, e.key)} <small>{accessLabel(dict, e)}</small></span>
            </li>
          ))}
        </ul>
      )}
      <Sprout className={styles.leaf} size={92} strokeWidth={1.2} aria-hidden="true" />
    </Card>
  );
}

export function JourneyCard({ lang, steps, dict }: { lang: Locale; steps: JourneyStep[]; dict: Dict }) {
  const p = dict.membershipPage;
  const last = steps.reduce((a, s, i) => (s.done ? i : a), -1); // the latest stage with a stored record is drawn as the current one
  return (
    <Card title={p.journeyTitle} Icon={Route}>
      <ol className={styles.journey}>
        {steps.map((s, i) => (
          <li key={s.key} data-done={s.done ? "" : undefined} data-current={i === last ? "" : undefined}>
            <span className={styles.dot} aria-hidden="true">{s.done && i !== last && <Check size={16} strokeWidth={3} />}</span>
            <strong>{p.steps[s.key].title}</strong>
            <span>{s.done ? p.steps[s.key].done : p.stepUnverified}</span>
            {s.date && <time dateTime={s.date}>{shortDate(lang, s.date)}</time>}
          </li>
        ))}
      </ol>
    </Card>
  );
}

/** No member documents exist in the system yet (no table, no bucket): an honest empty state, no placeholder files. */
export const DocumentsCard = ({ dict, demo, letterHref }: { dict: Dict; demo?: DemoMembershipDoc[] | null; letterHref?: string }) => (
  <Card id="mp-documents" title={dict.membershipPage.documentsTitle} Icon={FileText}>
    {demo ? <DemoDocuments docs={demo} dict={dict.membershipPage.demoDocs} /> : letterHref ? <a href={letterHref} download>{dict.membershipPage.approvalLetter}</a> : <Empty>{dict.membershipPage.documentsEmpty}</Empty>}
  </Card>
);
/** Payments: the member's renewal and history (children, from the server) or the honest "not available" line. */
export const PaymentsCard = ({ dict, children }: { dict: Dict; children?: React.ReactNode }) => (
  <Card id="mp-payments" title={dict.membershipPage.paymentsTitle} Icon={Wallet}>{children ?? <Empty>{dict.membershipPage.paymentsEmpty}</Empty>}</Card>
);

/** Member-visible events: only the member's own stored milestones, newest first. No audit or staff data. */
export function HistoryCard({ lang, steps, dict }: { lang: Locale; steps: JourneyStep[]; dict: Dict }) {
  const p = dict.membershipPage;
  const events = steps
    .filter((s): s is JourneyStep & { key: "applied" | "reviewed" | "approved"; date: string } => s.key !== "active" && !!s.date)
    .sort((a, b) => b.date.localeCompare(a.date));
  return (
    <Card id="mp-history" title={p.historyTitle} Icon={History}>
      {events.length === 0 ? (
        <Empty>{p.historyEmpty}</Empty>
      ) : (
        <ul className={styles.events}>
          {events.map((e) => (
            <li key={e.key}><span>{p.historyEvents[e.key]}</span><time dateTime={e.date}>{shortDate(lang, e.date)}</time></li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/** Contact details come from siteConfig (TDSP's own documents) only. */
export function SupportStrip({ dict }: { dict: Dict }) {
  const phone = siteConfig.phones[0];
  const [before, rest] = dict.membershipPage.support.split("{phone}");
  const [mid, after] = rest.split("{email}");
  return (
    <p className={styles.support}>
      <Info size={26} aria-hidden="true" />
      <span>{before}<a href={`tel:${phone.tel}`}><strong>{phone.display}</strong></a>{mid}<a href={`mailto:${siteConfig.email}`}>{siteConfig.email}</a>{after}</span>
    </p>
  );
}
