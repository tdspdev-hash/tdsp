import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Breadcrumb } from "@/components/Breadcrumb";
import pm from "@/components/member/Profile.module.css";
import { RequestsView } from "@/components/member/requests/RequestsView";
import { RetryButton } from "@/components/member/notifications/RetryButton";
import styles from "@/components/member/requests/Requests.module.css";
import { memberPath } from "@/components/member/sections";
import { requireMember } from "@/lib/auth/member";
import { getMyRequests } from "@/lib/data/service-requests";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).portal.nav.requests } : {};
}

/** Maombi ya Huduma: the member's own requests only. With no backend yet it says so; demo fixtures need an explicit non-production opt-in. */
export default async function ServiceRequestsPage({ params }: Props) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const { membership } = await requireMember(lang);
  if (membership.kind !== "active") return null;
  const d = getDictionary(lang).portal;
  const p = d.requestsPage;
  const state = await getMyRequests(membership);

  return (
    <>
      <div className={pm.crumb}>
        <Breadcrumb label={p.crumbLabel} items={[{ label: d.nav.dashboard, href: memberPath(lang, "dashboard") }, { label: d.nav.requests }]} />
      </div>
      {state.kind === "error" ? (
        <>
          <div className={pm.titleBlock}><h1>{d.nav.requests}</h1><p className={pm.sub}>{p.subtitle}</p></div>
          <div role="alert" className={styles.empty}><strong>{p.loadError}</strong><RetryButton label={p.retry} /></div>
        </>
      ) : (
        <RequestsView
          lang={lang}
          title={d.nav.requests}
          dict={p}
          rows={state.kind === "available" ? state.rows : []}
          allowed={state.allowed}
          mode={state.kind === "available" ? state.mode : "live"}
          base={memberPath(lang, "service-requests")}
          available={state.kind === "available"}
        />
      )}
    </>
  );
}
