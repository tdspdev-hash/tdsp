import { Alert } from "@/components/forms/Alert";
import { getOwnApplicantStatus } from "@/lib/data/applicantStatus";
import { getOwnAvatar } from "@/lib/data/avatar";
import type { MembershipState } from "@/lib/data/membership";
import { getOwnBilling } from "@/lib/data/payment";
import { getOwnProfile } from "@/lib/data/profile";
import type { Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { tsh } from "@/lib/membership/fees";
import { FreeDashboard } from "./FreeDashboard";
import { MembershipSteps } from "./MembershipSteps";
import { SavedDetails } from "./SavedDetails";
import styles from "./MemberArea.module.css";

/** The dashboard of an approved member who has no active package yet: nothing from a package is shown. */
export async function FreeHome({ lang, userId, email, membership }: { lang: Locale; userId: string; email: string | null; membership: Extract<MembershipState, { kind: "free" }> }) {
  const dict = getDictionary(lang);
  const m = dict.accountPage.member;
  const [billing, profile, status, avatar] = await Promise.all([getOwnBilling(), getOwnProfile(userId), getOwnApplicantStatus(), getOwnAvatar(userId)]);
  return (
    <div className={styles.stack}>
      <MembershipSteps current="package" dict={m.steps} fee={tsh(billing.kind === "found" ? billing.billing.joiningAmount : 0)} />
      {billing.kind === "found"
        ? <FreeDashboard lang={lang} userId={userId} membership={membership} billing={billing.billing} dict={{ member: m, categories: dict.portal.categories }} />
        : <Alert kind="error">{m.checkFailed}</Alert>}
      {profile && <SavedDetails userId={userId} profile={profile} email={email} avatarUrl={avatar?.url ?? null}
        items={{ photo: status?.photo ?? true, idDoc: status?.idDoc ?? true }}
        dict={{ join: dict.join, form: dict.form, profile: m.profile, saved: m.saved }} />}
    </div>
  );
}
