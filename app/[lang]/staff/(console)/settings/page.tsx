import { AlertTriangle, Building2, CheckCircle2, Clock, Coins, Globe, Languages, Mail, MinusCircle, Phone, Globe2, MapPin, Shield, SlidersHorizontal } from "lucide-react";
import Image from "next/image";
import { createClient } from "@/lib/supabase/server";
import { NotifyPrefs, OrgForm } from "@/components/staff/settings/SettingsForms";
import { PhotoCard } from "@/components/member/profile/PhotoCard";
import styles from "@/components/staff/Staff.module.css";
import { AdminNotice, AdminPageHeader } from "@/components/staff/ui";
import { SettingsNav } from "@/components/staff/settings/SettingsNav";
import px from "@/components/staff/settings/Settings.module.css";
import { getOwnProfile } from "@/lib/data/profile";
import { siteConfig } from "@/lib/site-config";
import { staffMetadata, staffPage } from "@/lib/staff/page";

type Props = { params: Promise<{ lang: string }> };
export const generateMetadata = ({ params }: Props) => staffMetadata(params, "settings");

type St = "ok" | "warn" | "na";
/** Shows whether things are configured, never their values: no key, password or server name reaches this page. Everything here is read-only: there is no database function to edit organisation or membership settings. */
export default async function StaffSettings({ params }: Props) {
  const { dict, s, p, header, user, roles } = await staffPage(params, "settings");
  const d = p.settings;
  const canEditOrg = roles.includes("admin") || roles.includes("super_admin");
  const u = d.ui;
  const name = (await getOwnProfile(user.id))?.full_name ?? user.email ?? "";
  const has = (...names: string[]) => names.every((n) => !!process.env[n]?.trim());
  const mail = has("MAIL_HOST", "MAIL_USERNAME", "MAIL_PASSWORD", "MAIL_FROM_ADDRESS") ? "ok" : "warn";
  const inbox = has("CONTACT_EMAIL_TO") ? "ok" : "warn";
  const images = has("EMAIL_IMAGE_BASE_URL") ? "ok" : "warn";
  const items: [string, St][] = [[u.sMail, mail], [u.sInbox, inbox], [u.sImages, images], [u.sNotify, "warn"], [u.sOrgEdit, canEditOrg ? "ok" : "na"], [u.sMembership, "na"]];
  const label: Record<St, string> = { ok: u.configured, warn: u.notConfigured, na: u.unavailable };
  const count = (k: St) => items.filter(([, v]) => v === k).length;
  const mark = (k: St, text?: string) => <span className={px.status} data-s={k}>{k === "ok" ? <CheckCircle2 size={18} aria-hidden="true" /> : k === "warn" ? <AlertTriangle size={18} aria-hidden="true" /> : <MinusCircle size={18} aria-hidden="true" />}{text ?? label[k]}</span>;
  const row = (Icon: React.ComponentType<{ size?: number; "aria-hidden"?: boolean | "true" }>, k: string, v: React.ReactNode) => <div key={k}><dt><Icon size={18} aria-hidden="true" />{k}</dt><dd>{v}</dd></div>;
  const roleText = roles.map((r) => p.staff.roleNames[r as keyof typeof p.staff.roleNames] ?? r).join(", ") || u.noRoles;
  const initials = name.trim().split(/\s+/).filter(Boolean).map((w, i, a) => (i === 0 || i === a.length - 1 ? w[0] : "")).join("").toUpperCase() || "?";
  const sb = await createClient();
  const { data: orgRaw } = await sb.rpc("get_organisation_settings" as never);
  const org = (orgRaw ?? null) as Record<string, string | null> | null;
  const { data: prefRaw } = await sb.rpc("staff_get_my_notification_preferences" as never);
  const prefs = (prefRaw ?? {}) as Record<string, boolean>;
  const phones = [org?.phone_primary, org?.phone_second].filter(Boolean).map((x) => ({ display: String(x) }));
  const phoneFallback = siteConfig.phones;
  const orgEmail = org?.email || siteConfig.email;
  const orgSite = org?.website || siteConfig.url;
  const orgValues = { nameEn: org?.name_en ?? dict.nav.orgDisplay, nameSw: org?.name_sw ?? dict.nav.orgDisplay, short: org?.short_name ?? "TDSP", phone1: org?.phone_primary ?? "", phone2: org?.phone_second ?? "", email: org?.email ?? "", address: org?.address ?? "", website: org?.website ?? "" };
  const navLabels = {
    navLabel: u.navLabel, overview: u.navOverview,
    items: [
      { id: "organisation", nav: u.navOrg, title: u.cOrg, text: u.cOrgX }, { id: "contact", nav: u.navContact, title: u.cContact, text: u.cContactX },
      { id: "email", nav: u.navEmail, title: u.cEmail, text: u.cEmailX }, { id: "account", nav: u.navAccount, title: u.cAccount, text: u.cAccountX },
      { id: "language", nav: u.navLang, title: u.cLang, text: u.cLangX }, { id: "system", nav: u.navSystem, title: u.cSystem, text: u.cSystemX },
    ],
  };
  const head = (Icon: React.ComponentType<{ size?: number; "aria-hidden"?: boolean | "true" }>, t: string, extra?: React.ReactNode) => <header><span className={px.hIcon} aria-hidden="true"><Icon size={22} aria-hidden="true" /></span><h2>{t}</h2>{extra}</header>;
  return (
    <>
      <span id="top" />
      <AdminPageHeader {...header} text={u.subtitle} />
      <SettingsNav labels={navLabels} />
      <section className={`${px.summary} ${px.summaryMobile}`} aria-label={u.summaryTitle}>
        <h2>{u.summaryTitle}</h2>
        <div><b>{count("ok")}</b><span>{u.configured}</span></div>
        <div><b>{count("warn")}</b><span>{u.notConfigured}</span></div>
        <div><b>{count("na")}</b><span>{u.unavailable}</span></div>
      </section>
      <div className={px.grid}>
        <section id="organisation" className={px.card} aria-label={u.orgProfile}>
          {head(Building2, u.orgProfile, <span className={px.badge}>{u.viewOnly}</span>)}
          <div className={px.org}>
            <Image src="/tdsp-logo.png" alt={u.logoAlt} width={72} height={72} />
            <div><strong>{dict.nav.orgDisplay}</strong><small>{u.shortName}: TDSP</small></div>
          </div>
          <p className={px.note}>{u.orgNote}</p>
          {canEditOrg && <OrgForm initial={orgValues} e={u.edit} l={{ phonePrimary: u.phonePrimary, phoneSecondary: u.phoneSecondary, officialEmail: u.officialEmail, website: u.website, address: u.address }} />}
        </section>
        <section id="contact" className={px.card} aria-label={u.cContact}>
          {head(Phone, u.cContact)}
          <dl className={px.rows}>
            {row(Phone, u.phonePrimary, (phones[0] ?? phoneFallback[0])?.display ?? <span className={px.muted}>{u.notSetValue}</span>)}
            {row(Phone, u.phoneSecondary, (phones[1] ?? phoneFallback[1])?.display ?? <span className={px.muted}>{u.notSetValue}</span>)}
            {row(Mail, u.officialEmail, orgEmail || <span className={px.muted}>{u.notSetValue}</span>)}
            {row(Globe2, u.website, orgSite)}
            {row(MapPin, u.address, org?.address || <span className={px.muted}>{u.notSetValue}</span>)}
          </dl>
        </section>
        <section id="email" className={px.card} aria-label={u.cEmail}>
          {head(Mail, u.cEmail)}
          <ul className={px.statusList}>{items.slice(0, 4).map(([k, v]) => <li key={k}><span>{k}</span>{mark(v)}</li>)}</ul>
          <NotifyPrefs initial={prefs} e={u.edit} />
        </section>
        <section id="account" className={px.card} aria-label={u.yourAccount}>
          {head(Shield, u.yourAccount)}
          <div className={px.who}>
            <span className={px.initials} aria-hidden="true">{initials}</span>
            <div><strong>{name}</strong><small><Mail size={14} aria-hidden="true" /> {user.email ?? "-"}</small><span className={px.role}><Shield size={14} aria-hidden="true" />{roleText}</span></div>
            <a href="#account-photo" className={px.btnLink}>{u.viewProfile}</a>
          </div>
        </section>
        <section id="language" className={px.card} aria-label={u.langTitle}>
          {head(Globe, u.langTitle)}
          <dl className={px.rows}>
            {row(Languages, u.defaultLang, u.english)}
            {row(Languages, u.availableLangs, `${u.english}, ${u.kiswahili}`)}
            {row(Clock, u.dateFormat, u.dateExample)}
            {row(Globe, u.timezone, u.tzValue)}
            {row(Coins, u.currency, u.currencyValue)}
          </dl>
          <p className={px.note}>{u.infoOnly}</p>
        </section>
        <section id="system" className={px.card} aria-label={u.systemTitle}>
          {head(SlidersHorizontal, u.systemTitle)}
          <ul className={px.sysList}>{items.map(([k, v]) => <li key={k}>{mark(v, "")}<span>{k}</span><b data-s={v}>{label[v]}</b></li>)}</ul>
        </section>
        <div id="account-photo" style={{ scrollMarginTop: 90 }}><PhotoCard userId={user.id} name={name} p={dict.portal.profilePage} /></div>
      </div>
      <AdminNotice title={u.noticeTitle} items={Object.values(d.waiting)} />
    </>
  );
}
