"use client";

import { useFormContext, useWatch } from "react-hook-form";
import type { OrganisationDictionary } from "@/lib/i18n/dictionaries/organisation-sw";
import type { RegisterValues } from "@/lib/validation/auth";
import ui from "../../ui.module.css";
import styles from "./Join.module.css";

export type AccountKind = "individual" | "group" | "ngo";

/** The kind of account follows the applicant type, so it survives a language switch with the rest of the draft. */
export const accountKind = (applicantType: string): AccountKind =>
  applicantType === "group" ? "group" : applicantType === "company_institution" ? "ngo" : "individual";

/** The first question of registration: a person, a group, or an NGO. */
export function AccountKindStep({ d }: { d: OrganisationDictionary }) {
  const { control, setValue } = useFormContext<RegisterValues>();
  const kind = accountKind(useWatch({ control, name: "applicantType" }));
  const choose = (next: AccountKind) => setValue("applicantType", next === "group" ? "group" : next === "ngo" ? "company_institution" : "");
  return (
    <div className={ui.field} role="radiogroup" aria-label={d.kind.label}>
      <span className={ui.label}>{d.kind.label}</span>
      <div className={styles.chips}>
        {(["individual", "group", "ngo"] as const).map((key) => (
          <label key={key} className={`${styles.chip} ${kind === key ? styles.chipOn : ""}`}>
            <input type="radio" name="accountKind" checked={kind === key} onChange={() => choose(key)} />
            <span className={styles.chipDot} aria-hidden="true" />
            <span>{d.kind[key]}</span>
          </label>
        ))}
      </div>
      {kind !== "individual" && <p className={ui.hint}>{d.kind.note}</p>}
    </div>
  );
}
