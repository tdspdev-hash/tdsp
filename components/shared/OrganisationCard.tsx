"use client";

import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { organisationDict } from "@/lib/i18n/organisation";
import { saveOrganisation } from "@/lib/membership/organisationSave";
import { createOrganisationSchema } from "@/lib/validation/organisation";
import { Alert } from "../forms/Alert";
import lg from "../account/LoginContent.module.css";
import styles from "../account/MemberArea.module.css";
import { EMPTY_ORGANISATION, OrganisationFields, type OrganisationInput, type OrganisationValues } from "./OrganisationFields";

/**
 * The one-time form for a group or NGO membership. Without personId it saves the signed-in applicant's own details;
 * with personId an agent saves them for a person they registered.
 */
export function OrganisationCard({ personId, type }: { personId?: string; /** Set when the application already says what it is, so the type cannot differ from the fee charged. */ type?: "group" | "ngo" | "institution" }) {
  const { lang } = useParams<{ lang: string }>();
  const d = organisationDict(lang);
  const schema = useMemo(() => createOrganisationSchema(d.errors), [d.errors]);
  const [message, setMessage] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const form = useForm<OrganisationInput, unknown, OrganisationValues>({ resolver: zodResolver(schema), defaultValues: { ...EMPTY_ORGANISATION, orgType: type ?? "group" } });

  const save = async (v: OrganisationValues) => {
    setMessage(null);
    const result = await saveOrganisation(v, personId);
    if (result !== "ok") return setMessage({ kind: "error", text: d.errors[result] });
    setMessage({ kind: "success", text: d.saved });
  };

  if (message?.kind === "success") return <section className={styles.card}><Alert kind="success">{message.text}</Alert></section>;

  return (
    <section className={styles.card} aria-labelledby="org-title">
      <h2 id="org-title">{d.title}</h2>
      <p>{d.text}</p>
      <form className={styles.stack} onSubmit={form.handleSubmit(save, () => setMessage({ kind: "error", text: d.errors.form }))} noValidate>
        <OrganisationFields form={form} d={d} fixedType={!!type} />
        {message && <Alert kind="error">{message.text}</Alert>}
        <button type="submit" className={lg.submit} disabled={form.formState.isSubmitting}>{form.formState.isSubmitting ? d.saving : d.save}</button>
      </form>
    </section>
  );
}
