"use client";

import { useParams } from "next/navigation";
import { useState } from "react";
import { organisationDict } from "@/lib/i18n/organisation";
import { createClient } from "@/lib/supabase/client";
import { ORGANISATION_BUCKET } from "@/lib/validation/organisation";
import styles from "./Staff.module.css";

type Rep = { full_name: string; role_title: string; phone: string; id_type: string | null; id_number: string | null; photo_path: string | null; photo?: string; id_document_path?: string | null; idDocument?: string };
type Org = { org_type: "group" | "ngo" | "institution"; name: string; registration_number: string | null; registered_on: string | null; certificate_path: string | null; certificate?: string; authorisation_path?: string | null; authorisation?: string; representatives: Rep[] };

/** Fetched only when asked. The database requires the private-details permission and logs each view. */
export function OrganisationDetails({ userId }: { userId: string }) {
  const { lang } = useParams<{ lang: string }>();
  const d = organisationDict(lang);
  const [org, setOrg] = useState<Org | null | "loading" | "denied" | "none">(null);

  const show = async () => {
    setOrg("loading");
    const supabase = createClient();
    const { data, error } = await supabase.rpc("admin_get_organisation" as never, { p_user_id: userId } as never);
    if (error) return setOrg("denied");
    const x = data as Org | null;
    if (!x) return setOrg("none");
    // Links that last one minute.
    const link = async (path: string | null) => (path ? (await supabase.storage.from(ORGANISATION_BUCKET).createSignedUrl(path, 60)).data?.signedUrl : undefined);
    setOrg({ ...x, certificate: await link(x.certificate_path), authorisation: await link(x.authorisation_path ?? null), representatives: await Promise.all(x.representatives.map(async (r) => ({ ...r, photo: await link(r.photo_path), idDocument: await link(r.id_document_path ?? null) }))) });
  };

  if (org === "loading") return <p role="status" className={styles.muted}>{d.staff.loading}</p>;
  if (org === "denied") return <p role="status" className={styles.msg} data-tone="bad">{d.staff.denied}</p>;
  if (org === "none") return <p role="status" className={styles.muted}>{d.staff.none}</p>;
  if (!org) return <div><button type="button" className={styles.btn} onClick={show}>{d.staff.show}</button><p className={styles.muted}>{d.staff.warn}</p></div>;
  return (
    <div>
      <dl className={styles.private}>
        <dt>{d.orgType}</dt><dd>{d.types[org.org_type]}</dd>
        <dt>{d.name}</dt><dd>{org.name}</dd>
        <dt>{d.registrationNumber}</dt><dd>{org.registration_number ?? "-"}</dd>
        <dt>{d.registeredOn}</dt><dd>{org.registered_on ?? "-"}</dd>
      </dl>
      {org.certificate && <a href={org.certificate} target="_blank" rel="noopener noreferrer">{d.staff.certificate}</a>}
      {org.authorisation && <> <a href={org.authorisation} target="_blank" rel="noopener noreferrer">{d.staff.authorisation}</a></>}
      {org.representatives.map((r, i) => (
        <div key={i}>
          <h4>{d.representative.replace("{n}", String(i + 1))}</h4>
          <dl className={styles.private}>
            <dt>{d.fullName}</dt><dd>{r.full_name}</dd>
            <dt>{d.role}</dt><dd>{r.role_title}</dd>
            <dt>{d.phone}</dt><dd>{r.phone}</dd>
            <dt>{d.idType}</dt><dd>{r.id_type ? d.idTypes[r.id_type as keyof typeof d.idTypes] : "-"}</dd>
            <dt>{d.idNumber}</dt><dd>{r.id_number ?? "-"}</dd>
          </dl>
          {r.photo && <a href={r.photo} target="_blank" rel="noopener noreferrer">{d.staff.photo}</a>}
          {r.idDocument && <> <a href={r.idDocument} target="_blank" rel="noopener noreferrer">{d.staff.idDocument}</a></>}
        </div>
      ))}
    </div>
  );
}
