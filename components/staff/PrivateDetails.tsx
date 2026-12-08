"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import styles from "./Staff.module.css";

type Dict = Dictionary["staff"]["panel"]["private"];
type Details = { date_of_birth: string | null; id_type: string | null; id_number: string | null };

/** Date of birth and identification, fetched only when asked. The database requires the permission and logs each view. */
export function PrivateDetails({ userId, d }: { userId: string; d: Dict }) {
  const [value, setValue] = useState<Details | null | "denied" | "none">(null);
  const show = async () => {
    const { data, error } = await createClient().rpc("admin_get_applicant_private", { p_user_id: userId });
    setValue(error ? "denied" : (data?.[0] ?? "none"));
  };
  if (value === "denied") return <p role="status" className={styles.msg} data-tone="bad">{d.denied}</p>;
  if (value === "none") return <p role="status" className={styles.muted}>{d.none}</p>;
  if (value) return <dl className={styles.private}><dt>{d.dob}</dt><dd>{value.date_of_birth ?? "-"}</dd><dt>{d.idType}</dt><dd>{value.id_type ?? "-"}</dd><dt>{d.idNumber}</dt><dd>{value.id_number ?? "-"}</dd></dl>;
  return <div><button type="button" className={styles.btn} onClick={show}>{d.show}</button><p className={styles.muted}>{d.warn}</p></div>;
}
