import { Alert } from "@/components/forms/Alert";
import styles from "@/components/staff/Staff.module.css";
import type { PersonOverview } from "@/lib/data/agent";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { OrganisationCard } from "../shared/OrganisationCard";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { organisationDict } from "@/lib/i18n/organisation";
import { SendApplication } from "./SendApplication";

/** For a person who is not an active member: where their application stands, and what the agent can still do. */
export function PersonStatus({ id, person, dict }: { id: string; person: PersonOverview; dict: Dictionary }) {
  const lang = dict === getDictionary("sw") ? "sw" : "en";
  const a = dict.agent;
  const app = person.application;
  const canSend = person.membership.kind === "none" && (!app || app.status === "needs_correction");
  return (
    <>
      <div className={styles.head}><h1>{person.profile.full_name}</h1><p>{a.view.notMember}</p></div>
      <section className={styles.item}>
        <span className={styles.badge} data-tone={app?.status === "rejected" ? "bad" : "wait"}>{a.status[app?.status ?? "none"]}</span>
        {app && <p>{a.view.reference}: <strong>{app.reference}</strong></p>}
        {app?.reviewNote && <Alert kind="error">{a.view.note}: {app.reviewNote}</Alert>}
      </section>
      {person.membership.kind === "none" && <details><summary>{organisationDict(lang).title}</summary><OrganisationCard personId={id} /></details>}
      {canSend && <SendApplication personId={id} needsPhoto={!person.details.photo} dict={dict} />}
    </>
  );
}
