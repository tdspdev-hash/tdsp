"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { FormProvider, useForm, useWatch, type FieldErrors, type FieldPath } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, ArrowRight, UserPlus } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import { accountPath } from "@/lib/navigation";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { registerMember, resendSignupCode, verifySignupCode, type AuthResult } from "@/lib/auth/client";
import { createRegisterSchema, type RegisterValues } from "@/lib/validation/auth";
import { Alert } from "../forms/Alert";
import { uploadApplicantPhoto, uploadIdDocument } from "@/lib/auth/applicantDetails";
import { MEMBERSHIP_FEATURES } from "@/lib/membership/features";
import { OtpForm } from "./OtpForm";
import { organisationDict } from "@/lib/i18n/organisation";
import { saveOrganisation } from "@/lib/membership/organisationSave";
import { createOrganisationSchema } from "@/lib/validation/organisation";
import { EMPTY_ORGANISATION, OrganisationFields, type OrganisationInput, type OrganisationValues } from "../shared/OrganisationFields";
import { AccountKindStep, accountKind } from "../membership/join/AccountKindStep";
import { CategoryStep } from "../membership/join/CategoryStep";
import { FeesStep } from "../membership/join/FeesStep";
import { PACKAGE_FEES_TZS, joiningFeeFor, tsh, type Plan } from "@/lib/membership/fees";
import { EMPTY_RECEIPT, RECEIPT_FAILED_KEY, checkReceipt, submitReceipt } from "@/lib/membership/payment";
import type { MembershipCategoryKey } from "@/lib/membership/categories";
import { createClient } from "@/lib/supabase/client";
import { IdentityLocationStep } from "../membership/join/IdentityLocationStep";
import { JoinStepper } from "../membership/join/JoinStepper";
import { PersonalStep } from "../membership/join/PersonalStep";
import { clearDraft, resetInitialDraft, saveDraft, useInitialDraft, type JoinDraft } from "../membership/join/useJoinDraft";
import { ReviewStep } from "../membership/join/ReviewStep";
import { WorkStep } from "../membership/join/WorkStep";
import lg from "./LoginContent.module.css";
import styles from "./JoinContent.module.css";

type Props = { lang: Locale; dict: Pick<Dictionary, "join" | "form" | "otp" | "accountPage"> };

const STEP_KEYS = ["basic", "identity", "work", "category", "fees", "confirm"] as const;
const LAST = STEP_KEYS.length;

/** Fields validated before leaving each step (the fees step has none: it is informational). */
const STEP_FIELDS: Record<number, FieldPath<RegisterValues>[]> = {
  1: ["fullName", "gender", "dateOfBirth", "phone", "email", "password", "confirmPassword", "photo"],
  2: ["idType", "idNumber", "idDocument", "region", "district", "ward", "adult"],
  3: ["applicantType", "applicantTypeOther", "occupation"],
  4: ["membershipCategory"],
  5: [],
};
const DEFAULTS: RegisterValues = { fullName: "", dateOfBirth: "", idType: "", idNumber: "", photo: null, idDocument: null, gender: "", phone: "", email: "", region: "", district: "", ward: "", village: "", applicantType: "", applicantTypeOther: "", occupation: "", membershipCategory: "", password: "", confirmPassword: "", adult: false, consent: false, terms: false };

/** The first step that holds a failed field (the review step owns the declaration). */
function firstStepWithError(errors: FieldErrors<RegisterValues>) {
  for (let n = 1; n <= 5; n++) if (STEP_FIELDS[n].some((f) => errors[f])) return n;
  return LAST;
}

/**
 * Six-step registration. Phase A authentication is unchanged: email + password sign-up through
 * registerMember (phone is the required contact number). The application itself is submitted by a
 * signed-in call, never anonymously. Date of birth, identification and photograph are NOT collected
 * (lib/membership/features.ts) and the payment step is informational only. Without Supabase configured
 * the last step reports "not connected" and never claims an account or application exists.
 */
export function JoinForm(props: Props) {
  const draft = useInitialDraft(usePathname());
  useEffect(() => resetInitialDraft, []); // leaving the form (language switch) forgets the cached read
  // Keyed so the form starts from the saved draft once the browser has read it (after hydration).
  return <JoinFormInner key={draft ? "draft" : "fresh"} {...props} draft={draft} />;
}

function JoinFormInner({ lang, dict, draft }: Props & { draft: JoinDraft | null }) {
  const router = useRouter();
  const { join, form } = dict;
  const schema = useMemo(() => createRegisterSchema(join.errors), [join.errors]);
  const [step, setStep] = useState(draft ? Math.min(Math.max(draft.step, 1), LAST) : 1);
  const [result, setResult] = useState<AuthResult | null>(null);
  /** Set once the account exists and is waiting for the emailed code. */
  const [codeEmail, setCodeEmail] = useState<string | null>(null);
  const [codeSent, setCodeSent] = useState(true);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);

  const methods = useForm<RegisterValues>({
    resolver: zodResolver(schema),
    defaultValues: { ...DEFAULTS, ...draft?.values },
  });
  const { handleSubmit, trigger, getValues, setError, clearErrors, formState: { isSubmitting } } = methods;
  const entered = useWatch({ control: methods.control });
  // Group/NGO details live in their own form (files are never kept in the browser draft).
  const od = organisationDict(lang);
  const orgSchema = useMemo(() => createOrganisationSchema(od.errors), [od.errors]);
  const orgForm = useForm<OrganisationInput, unknown, OrganisationValues>({ resolver: zodResolver(orgSchema), defaultValues: EMPTY_ORGANISATION });
  const kind = accountKind(entered.applicantType ?? "");
  // The organisation form follows the kind chosen in step 1, so step 3 shows the right positions.
  const { setValue: setOrgValue } = orgForm;
  useEffect(() => { if (kind !== "individual") setOrgValue("orgType", kind); }, [kind, setOrgValue]);
  /** True for an individual, or when the group/NGO details are complete. */
  const orgComplete = async () => {
    const k = accountKind(getValues("applicantType"));
    if (k === "individual") return true;
    orgForm.setValue("orgType", k);
    return orgForm.trigger();
  };
  useEffect(() => { saveDraft(step, entered as Partial<RegisterValues>); }, [step, entered]);

  // Move focus to the new step's heading so keyboard and screen-reader users land at the start of it.
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    headingRef.current?.focus();
  }, [step]);

  // The payment is kept outside the form schema: it is optional, and the agent and server checks do not use it.
  const [plan, setPlan] = useState<Plan>("yearly");
  const [receipt, setReceipt] = useState(EMPTY_RECEIPT);
  const [receiptError, setReceiptError] = useState<"fields" | "file" | null>(null);
  /** Sends the receipt once the application exists. A failure never blocks sign-up: the account page asks for it again. */
  const sendReceipt = async () => {
    if (checkReceipt(receipt) !== "ok" || !receipt.file) return;
    const { data } = await createClient().auth.getUser();
    const category = getValues("membershipCategory") as MembershipCategoryKey;
    const failed = !data.user || (await submitReceipt(data.user.id, { reference: receipt.reference.trim(), paidOn: receipt.paidOn, file: receipt.file, package: { category, plan } }));
    if (failed) window.sessionStorage.setItem(RECEIPT_FAILED_KEY, "1");
  };

  const next = async () => {
    // (Both action buttons carry a key: without it React reuses one DOM button and flips its type to
    // "submit" mid-click, which would submit the form when leaving the last-but-one step.)
    // trigger([]) would validate the WHOLE form, so informational steps (no fields) skip it.
    const fields = STEP_FIELDS[step];
    if (fields.length > 0 && !(await trigger(fields))) return;
    if (step === 3 && !(await orgComplete())) return;
    if (step === 5) {
      const state = checkReceipt(receipt);
      if (state === "fields" || state === "file") return setReceiptError(state);
      setReceiptError(null);
    }
    if (step === 1 && getValues("password") !== getValues("confirmPassword")) {
      setError("confirmPassword", { message: join.errors.passwordMismatch });
      return;
    }
    setStep((s) => Math.min(s + 1, LAST));
  };

  const [files, setFiles] = useState<{ photo: "saving" | "saved" | "failed"; idDoc: "saving" | "saved" | "failed"; org: "saving" | "saved" | "failed" }>({ photo: "saving", idDoc: "saving", org: "saving" });
  /** Saves each chosen file once. A file already saved is never uploaded again, so a retry cannot leave a second copy. */
  const saveFiles = async () => {
    const photo = MEMBERSHIP_FEATURES.photograph ? getValues("photo") : null;
    const doc = MEMBERSHIP_FEATURES.identification ? getValues("idDocument") : null;
    setFiles((f) => ({ photo: f.photo === "saved" ? "saved" : "saving", idDoc: f.idDoc === "saved" ? "saved" : "saving", org: f.org === "saved" ? "saved" : "saving" }));
    // First, so it is stored before the code step submits the application.
    if (files.org !== "saved") {
      const ok = accountKind(getValues("applicantType")) === "individual" || (await saveOrganisation(orgSchema.parse(orgForm.getValues()))) === "ok";
      setFiles((f) => ({ ...f, org: ok ? "saved" : "failed" }));
    }
    if (files.photo !== "saved") {
      const ok = !photo || (await uploadApplicantPhoto(photo)) === "ok";
      setFiles((f) => ({ ...f, photo: ok ? "saved" : "failed" }));
    }
    if (files.idDoc !== "saved") {
      const ok = !doc || (await uploadIdDocument(doc)) === "ok";
      setFiles((f) => ({ ...f, idDoc: ok ? "saved" : "failed" }));
    }
  };

  const onSubmit = async (v: RegisterValues) => {
    setResult(null);
    if (!(await orgComplete())) return setStep(3);
    const res = await registerMember(v, lang);
    if (res.status === "ok") clearDraft();
    // Sign-up already signed the person in, so their photograph and identification document are saved on TDSP's private
    // storage NOW, before the code is entered: a refresh or closed browser cannot lose them, and the code step only verifies.
    if (res.status === "ok" && res.needsCode) { setCodeSent(res.codeSent !== false); setCodeEmail(v.email); void saveFiles(); return; }
    if (res.status === "ok" && res.reference) await sendReceipt();
    setResult(res);
  };
  // A failed submit must never leave the user on a screen with no visible error: go to the step that has one.
  const onInvalid = (errors: FieldErrors<RegisterValues>) => setStep(firstStepWithError(errors));

  if (codeEmail) {
    const d = join.details;
    const failed = files.photo === "failed" || files.idDoc === "failed" || files.org === "failed";
    const saving = files.photo === "saving" || files.idDoc === "saving" || files.org === "saving";
    return (
      <>
      <div role="status" className={styles.done} data-testid="file-status">
        {saving && <p>{d.savingFiles}</p>}
        {files.photo === "saved" && getValues("photo") && <p>{d.uploaded}</p>}
        {files.idDoc === "saved" && getValues("idDocument") && <p>{d.idDocUploaded}</p>}
        {files.org === "saved" && kind !== "individual" && <p>{od.saved}</p>}
        {files.org === "failed" && <Alert kind="error">{od.later}</Alert>}
        {files.photo === "failed" && <Alert kind="error">{d.failed}</Alert>}
        {files.idDoc === "failed" && <Alert kind="error">{d.idDocFailed}</Alert>}
        {failed && !saving && <button type="button" className={lg.submit} onClick={() => void saveFiles()}>{d.retryUpload}</button>}
      </div>
      <OtpForm
        dict={dict}
        email={codeEmail}
        purpose="signup"
        codeJustSent={codeSent}
        onVerify={async (code) => {
          const verified = await verifySignupCode(code, files.photo === "saved" ? null : getValues("photo"), true, files.idDoc === "saved" ? null : getValues("idDocument"));
          if (verified.status === "ok") await sendReceipt();
          return verified;
        }}
        onResend={() => resendSignupCode(lang)}
        onVerified={() => {
          // The code step already signed the person in: go straight to their account (steps, receipt box). No second login.
          clearDraft();
          router.push(accountPath(lang));
          router.refresh();
        }}
        onChangeEmail={() => { setCodeEmail(null); setStep(1); }}
      />
      </>
    );
  }

  if (result?.status === "ok") {
    return (
      <div className={styles.done}>
        <Alert kind="success">{result.reference ? join.done.submittedTitle : join.done.title}</Alert>
        {result.reference ? (
          <dl className={styles.review}>
            <dt>{join.done.reference}</dt><dd><strong>{result.reference}</strong></dd>
            <dt>{join.review.name}</dt><dd>{getValues("fullName")}</dd>
            <dt>{join.done.status}</dt><dd>{join.done.statusSubmitted}</dd>
          </dl>
        ) : (
          <p>{join.done.confirmEmail}</p>
        )}
        <p>{result.reference ? join.done.review : join.done.next.replace("{fee}", tsh(joiningFeeFor(getValues("applicantType"))))}</p>
        {result.photo === "pending" && <p>{join.details.pending}</p>}
        {kind !== "individual" && <Alert kind="error">{od.afterLogin}</Alert>}
        {result.photo === "uploaded" && <p>{join.details.uploaded}</p>}
        {result.idDocument === "uploaded" && <p>{join.details.idDocUploaded}</p>}
        {result.idDocument === "failed" && <p>{join.details.idDocFailed} {join.details.idDocPending}</p>}
        {result.photo === "failed" && <p>{join.details.failed} {join.details.pending}</p>}
        <p>{join.done.notMember}</p>
        <Link href={`/${lang}/login`} className={lg.submit}>{join.loginLink}</Link>
      </div>
    );
  }

  const feedback =
    result?.status === "not_configured" ? form.notConfigured : result?.status === "already_registered" ? join.alreadyRegistered : result?.status === "rate_limited" ? form.rateLimited : result?.status === "error" ? form.genericError : null;

  const key = STEP_KEYS[step - 1];
  const heading = join.stepHeadings[key];
  // Steps stay mounted (hidden) so typed values survive Back and Continue.
  const pane = (n: number, body: React.ReactNode) => <div hidden={step !== n}>{body}</div>;

  return (
    <FormProvider {...methods}>
      <form onSubmit={handleSubmit(onSubmit, onInvalid)} onChange={(e: React.ChangeEvent<HTMLFormElement>) => { const n = (e.target as unknown as HTMLInputElement).name; if (n) clearErrors(n as FieldPath<RegisterValues>); }} noValidate className={styles.form}>
        <JoinStepper label={join.stepsLabel} steps={STEP_KEYS.map((k) => join.steps[k])} current={step} stepWord={join.progress.step} ofWord={join.progress.of} />
        <div className={styles.stepHead}>
          <h2 ref={headingRef} tabIndex={-1}>{heading.title}</h2>
          <p>{heading.text}</p>
        </div>

        {pane(1, <><AccountKindStep d={od} /><PersonalStep dict={dict} /></>)}
        {pane(2, <IdentityLocationStep dict={dict} />)}
        {pane(3, <><WorkStep dict={dict} kindChosen />{kind !== "individual" && <div><h3>{od.title}</h3><p>{od.text}</p><OrganisationFields form={orgForm} d={od} fixedType /></div>}</>)}
        {pane(4, <CategoryStep lang={lang} dict={dict} />)}
        {pane(5, <FeesStep dict={dict} plan={plan} onPlan={setPlan} receipt={receipt} onReceipt={setReceipt} error={receiptError} />)}
        {pane(6, <ReviewStep lang={lang} dict={dict} onEdit={setStep} total={tsh(joiningFeeFor(entered.applicantType) + (entered.membershipCategory ? PACKAGE_FEES_TZS[entered.membershipCategory as MembershipCategoryKey][plan] : 0))} attached={checkReceipt(receipt) === "ok"} />)}

        {feedback && <Alert kind="error">{feedback}</Alert>}

        <div className={styles.actions}>
          {step > 1 && (
            <button type="button" className={styles.back} onClick={() => setStep((s) => s - 1)}>
              <ArrowLeft size={20} aria-hidden="true" />
              {join.back}
            </button>
          )}
          {step < LAST ? (
            <button key="continue" type="button" className={lg.submit} onClick={next}>
              {join.next}
              <ArrowRight size={24} aria-hidden="true" />
            </button>
          ) : (
            <button key="submit" type="submit" className={lg.submit} disabled={isSubmitting}>
              <UserPlus size={26} aria-hidden="true" />
              {isSubmitting ? form.sending : join.submit}
            </button>
          )}
        </div>

        <p className={styles.haveAccount}>
          {join.haveAccount} <Link href={`/${lang}/login`}>{join.signIn}</Link>
        </p>
      </form>
    </FormProvider>
  );
}
