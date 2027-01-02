"use client";

import { useFormContext, useWatch } from "react-hook-form";
import type { OrganisationDictionary } from "@/lib/i18n/dictionaries/organisation-sw";
import type { RegisterValues } from "@/lib/validation/auth";
import ui from "../../ui.module.css";
import styles from "./Join.module.css";

export type AccountKind = "individual" | "group" | "ngo" | "institution";

/** The kind of account follows the applicant type, so it survives a language switch with the rest of the draft. */
export const accountKind = (applicantType: string): AccountKind =>
  applicantType === "group" || applicantType === "ngo" ? applicantType : applicantType === "company_institution" ? "institution" : "individual";

/** The first question of registration: a person, a group, an NGO or an institution. */
export function AccountKindStep({ d }: { d: OrganisationDictionary }) {
  const { control, setValue } = useFormContext<RegisterValues>();
  const kind = accountKind(useWatch({ control, name: "applicantType" }));
  const choose = (next: AccountKind) => setValue("applicantType", next === "institution" ? "company_institution" : next === "individual" ? "" : next);
  return (
    <div className={ui.field} role="radiogroup" aria-label={d.kind.label}>
      <span className={ui.label}>{d.kind.label}</span>
      <div className={styles.chips}>
        {(["individual", "group", "ngo", "institution"] as const).map((key) => (
          <label key={key} className={`${styles.chip} ${kind === key ? styles.chipOn : ""}`}>
            <input type="radio" name="accountKind" checked={kind === key} onChange={() => choose(key)} />
            <span className={styles.chipDot} aria-hidden="true" />
            <span>{d.kind[key]}</span>
          </label>
        ))}
      </div>
      {kind !== "individual" && (
        <>
          <p className={ui.label}>{d.kind.authorised}</p>
          <p className={ui.hint}>{kind === "group" ? d.kind.noteGroup : d.kind.note}</p>
        </>
      )}
    </div>
  );
}
