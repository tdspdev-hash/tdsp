import Link from "next/link";
import { redirect } from "next/navigation";
import { FileText, IdCard, Receipt } from "lucide-react";
import type { User } from "@supabase/supabase-js";
import { agentPath } from "@/lib/agent/config";
import { getAgentState } from "@/lib/data/agent";
import { getOwnApplication } from "@/lib/data/application";
import { getOwnApplicantStatus } from "@/lib/data/applicantStatus";
import { getOwnAvatar } from "@/lib/data/avatar";
import { MEMBERSHIP_FEATURES } from "@/lib/membership/features";
import { getOwnMembership } from "@/lib/data/membership";
import { getOwnBilling } from "@/lib/data/payment";
import { getOwnEmailVerified, getOwnProfile } from "@/lib/data/profile";
import type { Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { contactPath } from "@/lib/navigation";
import { Alert } from "../forms/Alert";
import { ApplicantDetails } from "./ApplicantDetails";
import { MEMBERSHIP_CATEGORY_KEYS, type MembershipCategoryKey } from "@/lib/membership/categories";
import { joiningFeeFor, tsh } from "@/lib/membership/fees";
import { isOrganisationType } from "@/lib/validation/auth";
import { MembershipSteps, type StepKey } from "./MembershipSteps";
import { OrganisationCard } from "../shared/OrganisationCard";
import { getOwnOrganisationMissing } from "@/lib/data/organisation";
import { PaymentCard } from "./PaymentCard";
import { AutoSubmitApplication } from "./AutoSubmitApplication";
import { SavedDetails } from "./SavedDetails";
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
  if (membership.kind === "active" || membership.kind === "free") redirect(memberPath(lang, "dashboard"));
  const profile = await getOwnProfile(user.id);
  const emailVerified = await getOwnEmailVerified(user.id);
  // A suspended, ended or expired member is not an applicant: no application prompt and no applicant forms.
  const showApplicant = membership.kind !== "inactive";
  const application = membership.kind === "error" || !showApplicant ? null : await getOwnApplication(user.id);
  const a = m.application;
  const agent = await getAgentState();
  const wantsBilling = application?.kind === "found";
  const billing = wantsBilling ? await getOwnBilling() : null;
  const joiningFor = m.payment.forJoining;
  const joiningPayment = billing?.kind === "found" ? billing.billing.payment : null;
  // Where this person is on the route. Server facts only; a submitted receipt is "waiting", never "paid".
  const step: StepKey | null =
    membership.kind !== "none" ? null
    : emailVerified === false ? "email"
    : application?.kind !== "found" ? "application"
    : application.status === "needs_correction" || application.status === "rejected" ? "application"
    : joiningPayment && joiningPayment.status === "submitted" ? "review"
    : joiningPayment && joiningPayment.status === "verified" ? "member"
    : application.status === "approved" ? "member"
    : "joining";
  const applicantStatus = showApplicant ? await getOwnApplicantStatus() : null;
  const detailsComplete = !!applicantStatus && applicantStatus.dob && applicantStatus.id && applicantStatus.photo && applicantStatus.idDoc;
  const avatar = await getOwnAvatar(user.id);
  // Groups, NGOs and institutions add their organisation and representatives once.
  const applicantType = application?.kind === "found" ? application.applicantType : application?.kind === "none" ? user.user_metadata?.applicant_type : null;
  const organisationCard = membership.kind === "none" && isOrganisationType(applicantType) && (await getOwnOrganisationMissing())
    ? <OrganisationCard type={applicantType === "company_institution" ? "institution" : applicantType === "ngo" ? "ngo" : "group"} /> : null;
  // The database works out what is owed; before there is an application, show the fee for the type chosen at sign-up.
  const fee = tsh(billing?.kind === "found" ? billing.billing.joiningAmount : joiningFeeFor(applicantType));
  // Details lock when the application is submitted, so asking for them afterwards (submitted, approved, active member)
  // can never succeed. Ask only before submission, or when TDSP sent the application back for correction.
  const detailsEditable = membership.kind === "none" && (application?.kind !== "found" || application.status === "needs_correction");
  const detailsCard = showApplicant && detailsEditable && !detailsComplete && (MEMBERSHIP_FEATURES.photograph || MEMBERSHIP_FEATURES.dateOfBirth || MEMBERSHIP_FEATURES.identification)
    ? <ApplicantDetails dict={{ details: dict.join.details, errors: dict.join.errors }} /> : null;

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

      {step && <MembershipSteps current={step} dict={m.steps} fee={fee} />}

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
            <p>{m.membership.text.replace("{fee}", fee)}</p>
          </>
        )}
        <Link href={contactPath(lang)} className={styles.link}>{m.membership.contact}</Link>
      </section>

      {application?.kind === "none" && detailsCard}
      {organisationCard}
      {application?.kind === "none" && detailsComplete && emailVerified !== false && <AutoSubmitApplication />}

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

      {application?.kind === "found" && billing && billing.kind !== "unavailable" && (
        <section className={styles.card} aria-labelledby="mb-payment">
          <h2 id="mb-payment">
            <Receipt size={26} aria-hidden="true" />
            {m.payment.joiningTitle}
          </h2>
          {billing.kind === "error" ? (
            <Alert kind="error">{m.checkFailed}</Alert>
          ) : (
            <>
              <p>{m.payment.joiningIntro.replace("{amount}", `TSh ${billing.billing.joiningAmount.toLocaleString("en-US")}`)}</p>
              <PaymentCard userId={user.id} payment={billing.billing.payment} open={(application.status === "submitted" || application.status === "needs_correction") && (!billing.billing.payment || billing.billing.payment.status === "rejected")} amountDue={billing.billing.joiningAmount} forLabel={joiningFor} dict={m.payment} packageChoice={{ fees: billing.billing.fees, category: (MEMBERSHIP_CATEGORY_KEYS as readonly string[]).includes(application.requestedCategory ?? "") ? (application.requestedCategory as MembershipCategoryKey) : null, names: m.free.cats, yearly: m.free.yearly, monthly: m.free.monthly }} />
            </>
          )}
        </section>
      )}

      {application?.kind !== "none" && detailsCard}

      {profile ? (
        <SavedDetails userId={user.id} profile={profile} email={user.email ?? null} avatarUrl={avatar?.url ?? null}
          items={{ photo: applicantStatus?.photo ?? true, idDoc: applicantStatus?.idDoc ?? true }}
          dict={{ join: dict.join, form: dict.form, profile: m.profile, saved: m.saved }} />
      ) : (
        <section className={styles.card} aria-labelledby="mb-profile">
          <h2 id="mb-profile">{m.profile.title}</h2>
          <Alert kind="error">{m.profile.loadError}</Alert>
        </section>
      )}
    </div>
  );
}
