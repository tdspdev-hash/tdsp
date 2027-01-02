import type { Locale } from "@/lib/i18n/config";
import { emailAlert, emailCodeBlock, emailDetails, emailLayout, emailMessageBox, emailNote, emailTitle } from "./layout";

export type CodePurpose = "signup" | "recovery";
export const CODE_MINUTES = 10;

type Copy = { subject: string; preheader: string; hello: string; title: string; lead: string; codeLabel: string; expires: string; warnTitle: string; warnText: string; ignore: string; auto: string };

/** Wording per language and purpose. TDSP is an organisation (shirika), never a company. */
const COPY: Record<Locale, Record<CodePurpose, Copy>> = {
  sw: {
    signup: {
      subject: "Msimbo wako wa uthibitisho wa TDSP",
      preheader: "Tumia msimbo huu kuthibitisha barua pepe yako.",
      hello: "Habari,",
      title: "Thibitisha Barua Pepe Yako",
      lead: "Karibu TDSP. Tumia msimbo wa uthibitisho hapa chini kuthibitisha barua pepe yako na kuendelea.",
      codeLabel: "Msimbo wako wa tarakimu 6",
      expires: `Msimbo huu unaisha muda baada ya dakika ${CODE_MINUTES}.`,
      warnTitle: "Usimpe mtu yeyote msimbo huu.",
      warnText: "Wafanyakazi wa TDSP hawakuombi msimbo huu kamwe.",
      ignore: "Kama hukujisajili TDSP, puuza ujumbe huu.",
      auto: "Huu ni ujumbe wa kiotomatiki, tafadhali usijibu moja kwa moja.",
    },
    recovery: {
      subject: "Msimbo wa kuweka nenosiri jipya la TDSP",
      preheader: "Tumia msimbo huu kuweka nenosiri jipya.",
      hello: "Habari,",
      title: "Weka Nenosiri Jipya",
      lead: "Tumepokea ombi la kuweka nenosiri jipya kwenye akaunti yako ya TDSP. Tumia msimbo hapa chini kuendelea.",
      codeLabel: "Msimbo wako wa tarakimu 6",
      expires: `Msimbo huu unaisha muda baada ya dakika ${CODE_MINUTES}.`,
      warnTitle: "Usimpe mtu yeyote msimbo huu.",
      warnText: "Wafanyakazi wa TDSP hawakuombi msimbo huu kamwe.",
      ignore: "Kama hukuomba kubadilisha nenosiri, puuza ujumbe huu; nenosiri lako halijabadilika.",
      auto: "Huu ni ujumbe wa kiotomatiki, tafadhali usijibu moja kwa moja.",
    },
  },
  en: {
    signup: {
      subject: "Your TDSP verification code",
      preheader: "Use this code to verify your email.",
      hello: "Hello,",
      title: "Verify Your Email",
      lead: "Welcome to TDSP. Use the verification code below to confirm your email address and continue.",
      codeLabel: "Your 6-digit verification code",
      expires: `This code expires in ${CODE_MINUTES} minutes.`,
      warnTitle: "Do not share this code with anyone.",
      warnText: "TDSP staff will never ask you for this code.",
      ignore: "If you did not create a TDSP account, please ignore this email.",
      auto: "This is an automated message, please do not reply directly.",
    },
    recovery: {
      subject: "Your TDSP password reset code",
      preheader: "Use this code to set a new password.",
      hello: "Hello,",
      title: "Set a New Password",
      lead: "We received a request to set a new password for your TDSP account. Use the code below to continue.",
      codeLabel: "Your 6-digit verification code",
      expires: `This code expires in ${CODE_MINUTES} minutes.`,
      warnTitle: "Do not share this code with anyone.",
      warnText: "TDSP staff will never ask you for this code.",
      ignore: "If you did not ask to change your password, ignore this message; your password has not changed.",
      auto: "This is an automated message, please do not reply directly.",
    },
  },
};

/** The code email in both forms: plain text (every client) and the branded HTML built from the shared design system. */
export function codeEmail(lang: Locale, purpose: CodePurpose, code: string): { subject: string; text: string; html: string } {
  const c = COPY[lang][purpose];
  const text = `${c.hello}\n\n${c.lead}\n\n${code}\n\n${c.expires} ${c.warnTitle} ${c.warnText}\n${c.ignore}\n\nTDSP`;
  const body = [
    emailTitle({ hello: c.hello, title: c.title, lead: c.lead }),
    emailCodeBlock({ label: c.codeLabel, code, expires: c.expires }),
    emailAlert({ title: c.warnTitle, text: c.warnText }),
    emailNote(c.ignore),
    emailNote(c.auto),
  ].join("\n");
  return { subject: c.subject, text, html: emailLayout({ lang, title: c.title, preheader: c.preheader, body }) };
}

const CONTACT_COPY = {
  sw: { phone: "Namba ya simu", project: "Mradi", subject: "Ujumbe mpya kutoka tovuti ya TDSP", preheader: "Ujumbe mpya umetumwa kupitia fomu ya Mawasiliano.", hello: "Habari,", title: "Ujumbe Mpya wa Mawasiliano", lead: "Umepokea ujumbe kupitia fomu ya Mawasiliano ya tovuti ya TDSP. Ukijibu barua pepe hii, jibu litamfikia mtumaji moja kwa moja.", name: "Jina", email: "Barua pepe", subjectLabel: "Mada", message: "Ujumbe", caution: "Maelezo haya yaliandikwa na mgeni wa tovuti. Yachukulie kwa tahadhari na usibofye viungo usivyovitarajia.", auto: "Huu ni ujumbe wa kiotomatiki kutoka kwenye tovuti ya TDSP." },
  en: { phone: "Mobile number", project: "Project", subject: "New message from the TDSP website", preheader: "A new message was sent through the Contact form.", hello: "Hello,", title: "New Contact Message", lead: "You received a message through the Contact form on the TDSP website. If you reply to this email, your reply goes straight to the sender.", name: "Name", email: "Email", subjectLabel: "Subject", message: "Message", caution: "These details were written by a website visitor. Treat them with care and do not click links you do not expect.", auto: "This is an automated message from the TDSP website." },
} as const;

/** The Contact-form message, as TDSP staff receive it. Everything the visitor typed is shown as plain, escaped text. */
export function contactMessageEmail(lang: Locale, m: { name: string; email: string; subject: string; message: string; /** Mobile number (+255...) given in the Give Us Funds window. */ phone?: string; /** Title and reference of a project, looked up on the server (never taken from the visitor). */ project?: string }): { subject: string; text: string; html: string } {
  const c = CONTACT_COPY[lang];
  const text = `${c.title}\n\n${c.name}: ${m.name}\n${c.email}: ${m.email}${m.phone ? `\n${c.phone}: ${m.phone}` : ""}\n${c.subjectLabel}: ${m.subject}${m.project ? `\n${c.project}: ${m.project}` : ""}\n\n${m.message}\n\n${c.caution}\n\nTDSP`;
  const body = [
    emailTitle({ hello: c.hello, title: c.title, lead: c.lead }),
    emailDetails([{ label: c.name, value: m.name }, { label: c.email, value: m.email, mailto: m.email }, ...(m.phone ? [{ label: c.phone, value: m.phone }] : []), { label: c.subjectLabel, value: m.subject }, ...(m.project ? [{ label: c.project, value: m.project }] : [])]),
    emailMessageBox({ label: c.message, text: m.message }),
    emailNote(c.caution),
    emailNote(c.auto),
  ].join("\n");
  return { subject: `${c.subject}: ${m.subject}`, text, html: emailLayout({ lang, title: c.title, preheader: c.preheader, body }) };
}

const RECEIPT_COPY = {
  sw: { subject: "Tumepokea ujumbe wako - TDSP", preheader: "Ujumbe wako umefika TDSP.", hello: "Habari,", title: "Tumepokea Ujumbe Wako", lead: "Asante kwa kuwasiliana na TDSP. Ujumbe wako umetumwa kwa TDSP kupitia fomu ya Mawasiliano.", subjectLabel: "Mada", ignore: "Kama hukutuma ujumbe huu, puuza barua pepe hii.", auto: "Huu ni ujumbe wa kiotomatiki, tafadhali usijibu moja kwa moja." },
  en: { subject: "We received your message - TDSP", preheader: "Your message reached TDSP.", hello: "Hello,", title: "We Received Your Message", lead: "Thank you for contacting TDSP. Your message was sent to TDSP through the Contact form.", subjectLabel: "Subject", ignore: "If you did not send this message, please ignore this email.", auto: "This is an automated message, please do not reply directly." },
} as const;

/**
 * The confirmation the sender gets. It carries only fixed wording and the chosen subject category (from a fixed list):
 * never the visitor's name or message, so the form cannot be used to deliver someone's own words to another inbox.
 */
export function contactReceiptEmail(lang: Locale, m: { subject: string }): { subject: string; text: string; html: string } {
  const c = RECEIPT_COPY[lang];
  const text = `${c.hello}\n\n${c.lead}\n\n${c.subjectLabel}: ${m.subject}\n\n${c.ignore}\n\nTDSP`;
  const body = [emailTitle({ hello: c.hello, title: c.title, lead: c.lead }), emailDetails([{ label: c.subjectLabel, value: m.subject }]), emailNote(c.ignore), emailNote(c.auto)].join("\n");
  return { subject: c.subject, text, html: emailLayout({ lang, title: c.title, preheader: c.preheader, body }) };
}

const FUNDING_THANKS_COPY = {
  sw: { subject: "Asante kwa kutuma taarifa zako - TDSP", preheader: "TDSP itawasiliana nawe hivi karibuni.", hello: "Habari,", title: "Asante Kwa Kutuma Taarifa Zako", lead: "Asante kwa kutuma taarifa zako za kuunga mkono mradi wa TDSP. TDSP watawasiliana nawe hivi karibuni na fomu ya kuunga mkono na maelezo ya malipo.", project: "Mradi", nothing: "Hakuna malipo yaliyofanywa, na hakuna malipo yanayohitajika hadi TDSP wawasiliane nawe.", ignore: "Kama hukutuma taarifa hizi, puuza barua pepe hii.", auto: "Huu ni ujumbe wa kiotomatiki, tafadhali usijibu moja kwa moja." },
  en: { subject: "Thank you for submitting your details - TDSP", preheader: "TDSP will contact you soon.", hello: "Hello,", title: "Thank You for Submitting", lead: "Thank you for submitting your details to support a TDSP project. TDSP will contact you soon with the support form and the payment details.", project: "Project", nothing: "Nothing has been paid, and no payment is needed until TDSP contacts you.", ignore: "If you did not submit these details, please ignore this email.", auto: "This is an automated message, please do not reply directly." },
} as const;

/** Thank-you to a supporter of a project. Fixed wording plus the project's name taken from the database, never text the visitor typed. */
export function fundingThanksEmail(lang: Locale, m: { project: string }): { subject: string; text: string; html: string } {
  const c = FUNDING_THANKS_COPY[lang];
  const text = `${c.hello}\n\n${c.lead}\n\n${c.project}: ${m.project}\n\n${c.nothing}\n\n${c.ignore}\n\nTDSP`;
  const body = [emailTitle({ hello: c.hello, title: c.title, lead: c.lead }), emailDetails([{ label: c.project, value: m.project }]), emailNote(c.nothing), emailNote(c.ignore), emailNote(c.auto)].join("\n");
  return { subject: c.subject, text, html: emailLayout({ lang, title: c.title, preheader: c.preheader, body }) };
}

const APPROVAL_COPY = {
  sw: { subject: "Uanachama wako wa TDSP umeidhinishwa", preheader: "Hati ya uthibitisho imeambatishwa.", hello: "Habari,", title: "Uanachama Umeidhinishwa", lead: "TDSP imeidhinisha ombi lako la uanachama. Hati ya uthibitisho imeambatishwa. Ingia kwenye akaunti yako kufungua dashibodi ya mwanachama.", number: "Namba ya uanachama", auto: "Huu ni ujumbe wa kiotomatiki, tafadhali usijibu moja kwa moja." },
  en: { subject: "Your TDSP membership is approved", preheader: "Your confirmation document is attached.", hello: "Hello,", title: "Membership Approved", lead: "TDSP has approved your membership application. A confirmation document is attached. Sign in to your account to open the member dashboard.", number: "Membership number", auto: "This is an automatic message, please do not reply to it." },
} as const;

export function approvalEmail(lang: Locale, m: { memberNumber: string }): { subject: string; text: string; html: string } {
  const c = APPROVAL_COPY[lang];
  const text = `${c.hello}\n\n${c.lead}\n\n${c.number}: ${m.memberNumber}\n\nTDSP`;
  const body = [emailTitle({ hello: c.hello, title: c.title, lead: c.lead }), emailDetails([{ label: c.number, value: m.memberNumber }]), emailNote(c.auto)].join("\n");
  return { subject: c.subject, text, html: emailLayout({ lang, title: c.title, preheader: c.preheader, body }) };
}

const PAYMENT_RECEIPT_COPY = {
  sw: { subject: "Risiti yako ya malipo ya TDSP", preheader: "Risiti imeambatishwa.", hello: "Habari,", title: "Tumepokea Malipo Yako", lead: "TDSP imehakiki malipo yako. Risiti imeambatishwa; ihifadhi kwa kumbukumbu zako.", number: "Namba ya risiti", amount: "Kiasi", auto: "Huu ni ujumbe wa kiotomatiki, tafadhali usijibu moja kwa moja." },
  en: { subject: "Your TDSP payment receipt", preheader: "Your receipt is attached.", hello: "Hello,", title: "Payment Received", lead: "TDSP has verified your payment. Your receipt is attached; keep it for your records.", number: "Receipt number", amount: "Amount", auto: "This is an automatic message, please do not reply to it." },
} as const;

export function paymentReceiptEmail(lang: Locale, m: { number: string; amount: number }): { subject: string; text: string; html: string } {
  const c = PAYMENT_RECEIPT_COPY[lang];
  const amount = `TSh ${m.amount.toLocaleString("en-US")}`;
  const text = `${c.hello}\n\n${c.lead}\n\n${c.number}: ${m.number}\n${c.amount}: ${amount}\n\nTDSP`;
  const body = [emailTitle({ hello: c.hello, title: c.title, lead: c.lead }), emailDetails([{ label: c.number, value: m.number }, { label: c.amount, value: amount }]), emailNote(c.auto)].join("\n");
  return { subject: c.subject, text, html: emailLayout({ lang, title: c.title, preheader: c.preheader, body }) };
}
