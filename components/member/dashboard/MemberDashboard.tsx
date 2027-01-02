import { publicPageFor } from "@/components/member/sections";
import type { MembershipState } from "@/lib/data/membership";
import { memberLocks } from "@/lib/auth/features";
import type { MemberNotification, NotificationsState } from "@/lib/data/notifications";
import type { DemoUsage } from "@/lib/demo-data/dashboard";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import type { MatrixRow } from "@/lib/membership/entitlements";
import { Banner } from "./Banner";
import { Welcome } from "./Welcome";
import styles from "./Dashboard.module.css";
import { MembershipSummary } from "./MembershipSummary";
import { NotificationsPanel } from "./NotificationsPanel";
import { QuickActions } from "./QuickActions";
import { SupportCard } from "./SupportCard";
import { UsagePanel } from "./UsagePanel";

type Props = {
  lang: Locale;
  membership: Extract<MembershipState, { kind: "active" }>;
  matrix: MatrixRow[] | null;
  notifications: NotificationsState<MemberNotification[]>;
  dict: Dictionary["portal"];
  demoUsage?: DemoUsage | null;
  name: string;
  /** Where this dashboard's links lead. The agent's assisted view passes the person's own address. */
  base?: string;
};

/**
 * The one member dashboard for Kawaida, Hai and Premium. The layout is identical; only the member's own record and
 * the server's approved entitlements (passed in as data) differ. Server component: no client state.
 */
export function MemberDashboard({ lang, membership, matrix, notifications, dict, demoUsage, name, base }: Props) {
  const h = dict.dash;
  const root = base ?? `/${lang}/member`;
  return (
    <div className={styles.dash}>
      <h1 className={styles.srOnly}>{dict.nav.dashboard}</h1>
      <Welcome lang={lang} name={name} dict={h} />
      <MembershipSummary lang={lang} membership={membership} dict={dict} />
      <QuickActions base={root} dict={h} locked={memberLocks(membership.entitlements)} lockedLabel={dict.sidebar.locked} />
      <div className={styles.pair}>
        <UsagePanel base={root} membership={membership} matrix={matrix} dict={dict} demoUsage={demoUsage} />
        <NotificationsPanel base={root} lang={lang} dict={h} notifs={dict.notifs} state={notifications} />
      </div>
      <Banner id="db-promo" variant="promo" title={h.promo.title} text={h.promo.text} image="/mw-hero.jpg" action={{ label: h.promo.button, href: publicPageFor(lang, "training") }} />
      <SupportCard dict={h} placement="page" />
    </div>
  );
}
