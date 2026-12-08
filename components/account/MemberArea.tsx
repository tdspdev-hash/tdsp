import Link from "next/link";
import { redirect } from "next/navigation";
import { FileText, IdCard, Receipt, UserRound } from "lucide-react";
import type { User } from "@supabase/supabase-js";
import { agentPath } from "@/lib/agent/config";
import { getAgentState } from "@/lib/data/agent";
import { getOwnApplication } from "@/lib/data/application";
import { MEMBERSHIP_FEATURES } from "@/lib/membership/features";
import { getOwnMembership } from "@/lib/data/membership";
import { getOwnPayment } from "@/lib/data/payment";
import { getOwnEmailVerified, getOwnProfile } from "@/lib/data/profile";
import type { Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { contactPath } from "@/lib/navigation";
import { Alert } from "../forms/Alert";
import { ApplicantDetails } from "./ApplicantDetails";
import { PaymentCard } from "./PaymentCard";
import { ProfileForm } from "./ProfileForm";
import { SignOutButton } from "./SignOutButton";
import { SubmitApplication } from "./SubmitApplication";
import { VerifyEmailCard } from "./VerifyEmailCard";
import { memberPath } from "../member/sections";
import styles from "./MemberArea.module.css";

/**
 * What a signed-in NON-member sees on the account page: membership status and their own
 * profile. Being signed in is not membership. Active members go to the member dashboard.
 */
export async function MemberArea({ lang, user }: { lang: Locale; user: User }) {
  const dict = getDictionary(lang);
  const d = dict.accountPage;
  const m = d.member;
  const membership = await getOwnMembership(user.id);
  if (membership.kind === "active") redirect(memberPath(lang, "dashboard"));
  const profile = await getOwnProfile(user.id);
  const emailVerified = await getOwnEmailVerified(user.id);
  // A suspended, ended or expired member is not an applicant: no application prompt and no applicant forms.
  const showApplicant = membership.kind !== "inactive";
  const application = membership.kind === "error" || !showApplicant ? null : await getOwnApplication(user.id);
  const a = m.application;
  const agent = await getAgentState();
  const payment = application?.kind === "found" ? await getOwnPayment() : null;

  return (
    <div className={`container ${styles.wrap}`}>
      <header className={styles.head}>
        <h1>
          {m.welcome}
          {profile ? `, ${profile.full_name}` : ""}
        </h1>
        <p role="status">
          {d.signedInAs} <strong>{user.email}</strong>
        </p>
        <SignOutButton label={d.signOut} />
        {agent.status !== "none" && <Link href={agentPath(lang)} className={styles.link}>{dict.agent.accountLink}</Link>}
      </header>

      {emailVerified === false && user.email && <VerifyEmailCard lang={lang} email={user.email} dict={dict} />}

      <section className={styles.card} aria-labelledby="mb-membership">
        <h2 id="mb-membership">
          <IdCard size={26} aria-hidden="true" />
          {m.membership.title}
        </h2>
        {membership.kind === "error" ? (
          <Alert kind="error">{m.checkFailed}</Alert>
        ) : membership.kind === "inactive" ? (
          <>
            <p className={styles.badge}>{m.membership.inactive.title[membership.status]}</p>
            <p>{m.membership.inactive.text[membership.status]}</p>
          </>
        ) : (
          <>
            <p className={styles.badge}>{m.membership.status}</p>
            <p>{m.membership.text}</p>
          </>
        )}
        <Link href={contactPath(lang)} className={styles.link}>{m.membership.contact}</Link>
      </section>

      {application && (
        <section className={styles.card} aria-labelledby="mb-application">
          <h2 id="mb-application">
            <FileText size={26} aria-hidden="true" />
            {a.title}
          </h2>
          {application.kind === "error" ? (
            <Alert kind="error">{m.checkFailed}</Alert>
          ) : application.kind === "none" ? (
            <>
              <p>{a.none}</p>
              <SubmitApplication dict={{ send: a.send, sending: a.sending, errors: a.errors }} />
            </>
          ) : (
            <>
              <dl className={styles.facts}>
                <dt>{a.reference}</dt>
                <dd><strong>{application.reference}</strong></dd>
                <dt>{a.statusLabel}</dt>
                <dd>{a.status[application.status]}</dd>
              </dl>
              <p>{a.text[application.status]}</p>
              {application.note && application.status !== "submitted" && (
                <p><strong>{a.note}:</strong> {application.note}</p>
              )}
            </>
          )}
        </section>
      )}

      {application?.kind === "found" && payment && payment.kind !== "unavailable" && (
        <section className={styles.card} aria-labelledby="mb-payment">
          <h2 id="mb-payment">
            <Receipt size={26} aria-hidden="true" />
            {m.payment.title}
          </h2>
          {payment.kind === "error" ? (
            <Alert kind="error">{m.checkFailed}</Alert>
          ) : (
            <PaymentCard userId={user.id} payment={payment.kind === "found" ? payment.payment : null} open={application.status === "submitted" || application.status === "needs_correction"} dict={m.payment} />
          )}
        </section>
      )}

      {showApplicant && (MEMBERSHIP_FEATURES.photograph || MEMBERSHIP_FEATURES.dateOfBirth || MEMBERSHIP_FEATURES.identification) && <ApplicantDetails dict={{ details: dict.join.details, errors: dict.join.errors }} />}

      <section className={styles.card} aria-labelledby="mb-profile">
        <h2 id="mb-profile">
          <UserRound size={26} aria-hidden="true" />
          {m.profile.title}
        </h2>
        {profile ? (
          <ProfileForm userId={user.id} profile={profile} dict={{ join: dict.join, form: dict.form, profile: m.profile }} />
        ) : (
          <Alert kind="error">{m.profile.loadError}</Alert>
        )}
      </section>
    </div>
  );
}
