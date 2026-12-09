import { Bell, IdCard, Receipt, Package } from "lucide-react";
import type { Billing } from "@/lib/data/payment";
import { getMyNotifications } from "@/lib/data/notifications";
import type { MembershipState } from "@/lib/data/membership";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { tsh } from "@/lib/membership/fees";
import { PackageSection } from "./PackageSection";
import styles from "./MemberArea.module.css";

type Member = Dictionary["accountPage"]["member"];

/**
 * The limited dashboard of a registered member with no active package: membership and payments, a package choice, and
 * notifications. It never shows a package benefit. The database allows a free member only these (migration 0023).
 */
export async function FreeDashboard({ lang, userId, membership, billing, dict }: {
  lang: Locale; userId: string; membership: Extract<MembershipState, { kind: "free" }>; billing: Billing; dict: { member: Member; categories: Record<"kawaida" | "hai" | "premium", string> };
}) {
  const m = dict.member;
  const f = m.free;
  const reviewing = billing.payment?.status === "submitted" && billing.payment.plan !== null;
  const key = reviewing ? "pending" : billing.selection ? "selected" : membership.lapsed ? "lapsed" : "free";
  const notifs = await getMyNotifications("all", 5);
  const when = (iso: string) => new Date(iso).toLocaleDateString(lang === "sw" ? "sw-TZ" : "en-GB", { day: "numeric", month: "short", year: "numeric" });

  return (
    <>
      <section className={styles.card} aria-labelledby="mb-membership">
        <h2 id="mb-membership"><IdCard size={26} aria-hidden="true" />{m.membership.title}</h2>
        <p className={styles.badge} data-testid="free-status">{f.status[key]}</p>
        <dl className={styles.facts}>
          <dt>{f.number}</dt><dd><strong>{membership.memberNumber}</strong></dd>
          <dt>{f.joiningLabel}</dt><dd>{f.joiningVerified}</dd>
          <dt>{f.packageLabel}</dt>
          <dd>{billing.selection ? `${f.cats[billing.selection.category]}, ${billing.selection.plan === "monthly" ? f.monthly : f.yearly}` : membership.package && membership.lapsed ? f.cats[membership.package] : f.noPackage}</dd>
        </dl>
        {membership.lapsed && membership.validUntil && <p>{f.lapsedText.replace("{date}", when(membership.validUntil))}</p>}
        <p>{f.explain}</p>
      </section>

      <section className={styles.card} aria-labelledby="mb-package">
        <h2 id="mb-package"><Package size={26} aria-hidden="true" />{f.packagesTitle}</h2>
        <PackageSection lang={lang} userId={userId} fees={billing.fees} selection={billing.selection} payment={billing.payment} reviewing={reviewing} lapsed={membership.lapsed}
          dict={{ free: f, payment: m.payment, categories: dict.categories }} />
      </section>

      <section className={styles.card} aria-labelledby="mb-history">
        <h2 id="mb-history"><Receipt size={26} aria-hidden="true" />{f.historyTitle}</h2>
        {billing.history.length === 0 ? <p>{f.historyEmpty}</p> : (
          <ul className={styles.history}>
            {billing.history.map((p, i) => (
              <li key={i}>
                <strong>{tsh(p.amount)}</strong>
                <span>{p.joining > 0 ? m.payment.forJoining : `${m.payment.forPackage}: ${p.category ? f.cats[p.category] : ""}${p.plan ? `, ${p.plan === "monthly" ? f.monthly : f.yearly}` : ""}`}</span>
                <span>{p.paidOn}</span>
                <span>{m.payment.status[p.status]}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={styles.card} aria-labelledby="mb-notifs">
        <h2 id="mb-notifs"><Bell size={26} aria-hidden="true" />{f.notifTitle}</h2>
        {notifs.kind !== "available" ? <p>{f.notifUnavailable}</p> : notifs.value.length === 0 ? <p>{f.notifEmpty}</p> : (
          <ul className={styles.history}>
            {notifs.value.map((n) => <li key={n.id}><strong>{n.title}</strong><span>{when(n.createdAt)}</span></li>)}
          </ul>
        )}
      </section>
    </>
  );
}
