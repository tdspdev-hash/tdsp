import { PhotoCard } from "@/components/member/profile/PhotoCard";
import styles from "@/components/staff/Staff.module.css";
import { AdminNotice, AdminPageHeader } from "@/components/staff/ui";
import { getOwnProfile } from "@/lib/data/profile";
import { siteConfig } from "@/lib/site-config";
import { staffMetadata, staffPage } from "@/lib/staff/page";

type Props = { params: Promise<{ lang: string }> };
export const generateMetadata = ({ params }: Props) => staffMetadata(params, "settings");

/** Shows whether things are configured, never their values: no key, password or server name reaches this page. */
export default async function StaffSettings({ params }: Props) {
  const { dict, s, p, header, user, roles } = await staffPage(params, "settings");
  const d = p.settings;
  const name = (await getOwnProfile(user.id))?.full_name ?? user.email ?? "";
  const has = (...names: string[]) => names.every((n) => !!process.env[n]?.trim());
  const state = (ok: boolean, no: string = d.notSet) => (ok ? d.set : no);
  const blocks: [string, [string, string][]][] = [
    [d.org, [[d.name, dict.nav.orgDisplay]]],
    [d.contact, [[d.phones, siteConfig.phones.map((x) => x.display).join(", ")], [d.email, siteConfig.email]]],
    [d.mail, [[d.smtp, state(has("MAIL_HOST", "MAIL_USERNAME", "MAIL_PASSWORD", "MAIL_FROM_ADDRESS"))], [d.inbox, state(has("CONTACT_EMAIL_TO"), d.official)], [d.images, state(has("EMAIL_IMAGE_BASE_URL"))]]],
    [d.account, [[d.signedInAs, user.email ?? "-"], [d.roles, roles.map((r) => p.staff.roleNames[r as keyof typeof p.staff.roleNames] ?? r).join(", ") || d.none]]],
    [d.languages, [["Kiswahili | English", d.languagesText]]],
  ];
  return (
    <>
      <AdminPageHeader {...header} />
      <div className={styles.grid}>
        <PhotoCard userId={user.id} name={name} p={dict.portal.profilePage} />
        {blocks.map(([title, rows]) => (
          <section key={title} className={styles.card} aria-label={title}>
            <h2>{title}</h2>
            <dl className={styles.private}>{rows.map(([k, v]) => <div key={k} style={{ display: "contents" }}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          </section>
        ))}
      </div>
      <AdminNotice title={s.panel.waitingTitle} items={Object.values(d.waiting)} />
    </>
  );
}
