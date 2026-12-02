import { publicPageFor } from "@/components/member/sections";
import type { MembershipState } from "@/lib/data/membership";
import type { MemberNotification, NotificationsState } from "@/lib/data/notifications";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import type { MatrixRow } from "@/lib/membership/entitlements";
import { Banner } from "./Banner";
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
};

/**
 * The one member dashboard for Kawaida, Hai and Premium. The layout is identical; only the member's own record and
 * the server's approved entitlements (passed in as data) differ. Server component: no client state.
 */
export function MemberDashboard({ lang, membership, matrix, notifications, dict }: Props) {
  const h = dict.dash;
  return (
    <div className={styles.dash}>
      <h1 className={styles.srOnly}>{dict.nav.dashboard}</h1>
      <Banner id="db-hero" variant="hero" title={h.heroTitle} text={h.heroText} image="/hero-farmer.jpg" priority />
      <MembershipSummary lang={lang} membership={membership} dict={dict} />
      <QuickActions lang={lang} dict={h} />
      <div className={styles.pair}>
        <UsagePanel membership={membership} matrix={matrix} dict={dict} />
        <NotificationsPanel lang={lang} dict={h} notifs={dict.notifs} state={notifications} />
      </div>
      <Banner id="db-promo" variant="promo" title={h.promo.title} text={h.promo.text} image="/mw-hero.jpg" action={{ label: h.promo.button, href: publicPageFor(lang, "training") }} />
      <SupportCard dict={h} placement="page" />
    </div>
  );
}
