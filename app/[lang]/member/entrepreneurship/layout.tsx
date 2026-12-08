import { notFound } from "next/navigation";
import { Breadcrumb } from "@/components/Breadcrumb";
import pm from "@/components/member/Profile.module.css";
import { EntNav } from "@/components/member/entrepreneurship/EntNav";
import styles from "@/components/member/entrepreneurship/Entrepreneurship.module.css";
import { memberPath } from "@/components/member/sections";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";

type Props = { children: React.ReactNode; params: Promise<{ lang: string }> };

/**
 * Shared shell of the Ujasiriamali module: breadcrumb and the section bar above every page. The member portal's own header, sidebar,
 * bottom bar and footer come from app/[lang]/member/layout.tsx. Access is checked in each page (requireMember), not here:
 * layouts are not re-run on client navigation.
 */
export default async function EntrepreneurshipLayout({ children, params }: Props) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const d = getDictionary(lang).portal;
  const e = d.entrepreneurship;
  return (
    <div className={styles.shell}>
      <div className={pm.crumb}>
        <Breadcrumb label={e.crumbLabel} items={[{ label: d.nav.dashboard, href: memberPath(lang, "dashboard") }, { label: d.nav.entrepreneurship }]} />
      </div>
      <EntNav lang={lang} dict={e} />
      {children}
    </div>
  );
}
