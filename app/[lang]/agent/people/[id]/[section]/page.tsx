import Link from "next/link";
import { notFound } from "next/navigation";
import { FileText, GraduationCap, Store } from "lucide-react";
import { PersonStatus } from "@/components/agent/PersonStatus";
import styles from "@/components/member/requests/Requests.module.css";
import { publicPageFor } from "@/components/member/sections";
import { personPage } from "@/lib/agent/page";

const SECTIONS = { markets: Store, training: GraduationCap, documents: FileText } as const;

/** Sections with no personal records yet: the same honest "not available" wording the member sees. */
export default async function PersonSectionPage({ params }: { params: Promise<{ lang: string; id: string; section: string }> }) {
  const { section } = await params;
  if (!(section in SECTIONS)) notFound();
  const { lang, id, person, dict } = await personPage(params);
  if (person.membership.kind !== "active") return <PersonStatus id={id} person={person} dict={dict} />;
  const key = section as keyof typeof SECTIONS;
  const p = { markets: dict.portal.marketsPage, training: dict.portal.trainingPage, documents: dict.portal.documentsPage }[key];
  const Icon = SECTIONS[key];
  const publicPage = publicPageFor(lang, key);
  return (
    <>
      <h1>{dict.portal.nav[key]}</h1>
      <div className={styles.empty} role="status">
        <Icon size={36} aria-hidden="true" />
        <strong>{p.unavailableTitle}</strong>
        <p>{p.unavailable}</p>
        {publicPage && <Link href={publicPage} className={styles.btnOutline}>{p.publicPage}</Link>}
      </div>
    </>
  );
}
