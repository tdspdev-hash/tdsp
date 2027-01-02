"use client";

import { useEffect, useState } from "react";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { createClient } from "@/lib/supabase/client";
import mv from "../membership/Membership.module.css";
import styles from "./Farmers.module.css";

type D = Dictionary["staff"]["panel"]["farmers"]["list"];
type Record_ = { kind: "farmer" | "group"; id: string; name: string | null; contact_name: string | null; phone: string | null; status: string; is_sample: boolean };

/** The farmers and groups of one district, by name. Administrators only; the database refuses anyone else. */
export function DistrictRecords({ regionId, districtId, d }: { regionId: number | null; districtId: number | null; d: D }) {
  const [rows, setRows] = useState<Record_[] | "loading" | "failed">("loading");

  useEffect(() => {
    let live = true;
    void createClient().rpc("admin_list_district_farmers" as never, { p_region: regionId, p_district: districtId } as never)
      .then(({ data, error }) => { if (live) setRows(error ? "failed" : (data as Record_[])); });
    return () => { live = false; };
  }, [regionId, districtId]);

  if (rows === "loading") return <p role="status" className={mv.muted}>{d.loading}</p>;
  if (rows === "failed") return <p role="alert" className={mv.muted}>{d.failed}</p>;

  return (
    <>
      {(["farmer", "group"] as const).map((kind) => {
        const list = rows.filter((r) => r.kind === kind);
        return (
          <div key={kind}>
            <h3>{kind === "farmer" ? d.farmers : d.groups} ({list.length})</h3>
            {list.length === 0 ? <p className={mv.muted}>{d.none}</p> : (
              <ul className={styles.bars}>
                {list.map((r) => (
                  <li key={r.id} className={styles.bar}>
                    <strong>{r.name ?? (r.is_sample ? d.sample : d.noName)}</strong>
                    <span className={mv.muted}>{[r.contact_name, r.phone, r.status === "inactive" ? d.inactive : null].filter(Boolean).join(" · ")}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </>
  );
}
