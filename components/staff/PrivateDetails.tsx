"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { DocumentPreview } from "./DocumentPreview";
import styles from "./Staff.module.css";

type Dict = Dictionary["staff"]["panel"]["private"];
type Details = { date_of_birth: string | null; id_type: string | null; id_number: string | null; photo_path?: string | null };

/** Date of birth and identification, fetched only when asked. The database requires the permission and logs each view. */
export function PrivateDetails({ userId, d }: { userId: string; d: Dict }) {
  const [value, setValue] = useState<Details | null | "denied" | "none">(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [doc, setDoc] = useState<{ url: string | null; path?: string; state: "idle" | "none" | "denied" | "ready" }>({ url: null, state: "idle" });
  // The document is a separate, audited request (its own database function and storage permission).
  const showDoc = async () => {
    const supabase = createClient();
    const { data, error } = await supabase.rpc("admin_get_applicant_id_document" as never, { p_user_id: userId } as never);
    if (error) return setDoc({ url: null, state: "denied" });
    const path = (data as { id_document_path: string | null }[] | null)?.[0]?.id_document_path;
    if (!path) return setDoc({ url: null, state: "none" });
    const url = (await supabase.storage.from("applicant-id-documents").createSignedUrl(path, 60)).data?.signedUrl ?? null;
    setDoc(url ? { url, path, state: "ready" } : { url: null, state: "denied" });
  };
  const show = async () => {
    const supabase = createClient();
    const { data, error } = await supabase.rpc("admin_get_applicant_private", { p_user_id: userId });
    setValue(error ? "denied" : (data?.[0] ?? "none"));
    // A link that lasts one minute; the storage rule needs the same permission and the photo must be on the record.
    const path = error ? null : data?.[0]?.photo_path;
    if (path) setPhoto((await supabase.storage.from("applicant-photos").createSignedUrl(path, 60)).data?.signedUrl ?? null);
  };
  if (value === "denied") return <p role="status" className={styles.msg} data-tone="bad">{d.denied}</p>;
  if (value === "none") return <p role="status" className={styles.muted}>{d.none}</p>;
  if (value) return <>{photo && <img src={photo} alt={d.photoAlt} width={120} height={150} style={{ objectFit: "cover", borderRadius: 8 }} />}<dl className={styles.private}><dt>{d.dob}</dt><dd>{value.date_of_birth ?? "-"}</dd><dt>{d.idType}</dt><dd>{value.id_type ?? "-"}</dd><dt>{d.idNumber}</dt><dd>{value.id_number ?? "-"}</dd></dl>
    <div>
      <dl className={styles.private}><dt>{d.idDoc}</dt><dd>
        {doc.state === "ready" && doc.url ? <><a href={doc.url} target="_blank" rel="noopener noreferrer" data-testid="id-document-link">{d.showIdDoc}</a><DocumentPreview url={doc.url} path={doc.path ?? ""} title={d.idDoc} openLabel={d.showIdDoc} failedLabel={d.denied} /></>
          : doc.state === "none" ? d.noIdDoc
          : doc.state === "denied" ? d.denied
          : <button type="button" className={styles.btn} onClick={showDoc}>{d.showIdDoc}</button>}
      </dd></dl>
      <p className={styles.muted}>{d.idDocWarn}</p>
    </div></>;
  return <div><button type="button" className={styles.btn} onClick={show}>{d.show}</button><p className={styles.muted}>{d.warn}</p></div>;
}
