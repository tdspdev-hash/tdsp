"use client";

import { Download, FileText } from "lucide-react";
import { useState } from "react";
import type { DemoMembershipDoc } from "@/lib/demo-data/membership";
import styles from "./Membership.module.css";

type Dict = { certificate: string; guide: string; download: string; note: string };

/** Demonstration rows: the button never downloads or claims a file exists. */
export function DemoDocuments({ docs, dict }: { docs: DemoMembershipDoc[]; dict: Dict }) {
  const [note, setNote] = useState(false);
  return (
    <>
      <ul className={styles.docs}>
        {docs.map((d) => (
          <li key={d.key}>
            <span className={styles.docIcon} aria-hidden="true"><FileText size={22} /></span>
            <span className={styles.docText}><strong>{dict[d.key]}</strong><small>{d.subtitle}</small></span>
            <button type="button" className={styles.docBtn} aria-label={`${dict.download} ${dict[d.key]}`} onClick={() => setNote(true)}><Download size={16} aria-hidden="true" />{dict.download}</button>
          </li>
        ))}
      </ul>
      {note && <p role="status" className={styles.docNote}>{dict.note}</p>}
    </>
  );
}
