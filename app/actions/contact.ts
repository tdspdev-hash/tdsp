"use server";

import { headers } from "next/headers";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { contactMessageEmail, contactReceiptEmail, fundingThanksEmail } from "@/lib/mail/templates";
import { sendMail } from "@/lib/mail/send";
import { getProject } from "@/lib/data/projects";
import { siteConfig } from "@/lib/site-config";
import { createContactSchema } from "@/lib/validation/contact";
import { createFundingInterestSchema } from "@/lib/validation/funding-interest";

/**
 * The Contact form's delivery: the message is emailed to TDSP through TDSP's own SMTP, with the visitor's address as
 * reply-to. The recipient is CONTACT_EMAIL_TO when set (a development inbox), otherwise siteConfig.email. Nothing is
 * stored. "ok" means the mail server ACCEPTED the message; any other result means it was not sent, and the form says so.
 * After a successful send the visitor gets a short confirmation with fixed wording only (never their name or message,
 * so the form cannot deliver someone's own text to a stranger); the limits below bound how often that can happen.
 *
 * Spam guards, best effort: a hidden field that people never fill, a minimum fill time (1.5 seconds on the page), field limits, and a short
 * per-address and per-network limit kept in this server's memory (it resets when the server restarts and is not shared
 * between servers; a firm limit needs a database table, which is a separate decision).
 */
export type ContactResult = { status: "ok" | "invalid" | "too_fast" | "rate_limited" | "not_configured" | "failed"; /** true when the confirmation to the sender was also accepted */ receipt?: boolean };
type Input = { name: string; email: string; subject: string; message: string; website?: string; elapsedMs?: number; /** Slug of the project the visitor wants to support (subject "fund"). Checked against published projects on the server. */ project?: string };

const MIN_FILL_MS = 1500;
const IP_PER_HOUR = Number(process.env.TDSP_CONTACT_IP_LIMIT) || 10; // tests raise it: every test request comes from one local address
const hits = new Map<string, number[]>();
function limited(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  const over = recent.length >= max;
  if (!over) recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) for (const [k, v] of hits) if (v.every((t) => now - t >= windowMs)) hits.delete(k);
  return over;
}

export async function sendContactMessageAction(lang: string, input: Input): Promise<ContactResult> {
  if (!isLocale(lang)) return { status: "invalid" };
  const dict = getDictionary(lang).contactPage.form;
  const parsed = createContactSchema(dict.errors).safeParse(input);
  if (!parsed.success) return { status: "invalid" };
  if (input.website) return { status: "ok" }; // the hidden field: only a program fills it, so it gets no email and no clue
  if (typeof input.elapsedMs !== "number" || input.elapsedMs < MIN_FILL_MS) return { status: "too_fast" }; // measured on the page, so a wrong clock on the visitor's device cannot trip it

  const v = parsed.data;
  const forwarded = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim();
  if (limited(`email:${v.email.toLowerCase()}`, 3, 10 * 60_000) || (forwarded && limited(`ip:${forwarded}`, IP_PER_HOUR, 60 * 60_000))) return { status: "rate_limited" };

  const subject = dict.subjects[v.subject as keyof typeof dict.subjects] ?? v.subject;
  // The project's name and reference come from the database, so a visitor cannot put another name in the email. Unknown or unpublished slugs are ignored.
  let project: string | undefined;
  if (v.subject === "fund" && typeof input.project === "string" && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(input.project) && input.project.length <= 60) {
    const found = (await getProject(lang, input.project)).project;
    if (found) project = `${found.title} (${found.slug})`;
  }
  const mail = contactMessageEmail(lang, { name: v.name, email: v.email, subject, message: v.message, project });
  const to = process.env.CONTACT_EMAIL_TO?.trim() || siteConfig.email;
  const sent = await sendMail({ to, replyTo: v.email, ...mail });
  if (sent !== "sent") return { status: sent === "not_configured" ? "not_configured" : "failed" };
  const receipt = await sendMail({ to: v.email, ...contactReceiptEmail(lang, { subject }) }); // best effort: the message itself already arrived
  return { status: "ok", receipt: receipt === "sent" };
}

/**
 * "Give Us Funds": a supporter leaves a name, email and mobile number for one published project. TDSP is emailed through the
 * same mail path, limits and trap field as the Contact form; nothing is stored and nothing is paid. The project's name comes
 * from the database, never from the visitor.
 */
export async function sendFundingInterestAction(lang: string, input: { project: string; name: string; email: string; phone: string; note?: string; website?: string; elapsedMs?: number }): Promise<ContactResult> {
  if (!isLocale(lang)) return { status: "invalid" };
  const d = getDictionary(lang);
  const modal = d.projectsPage.funding.modal;
  const parsed = createFundingInterestSchema(modal.errors).safeParse(input);
  if (!parsed.success) return { status: "invalid" };
  if (input.website) return { status: "ok" };
  if (typeof input.elapsedMs !== "number" || input.elapsedMs < MIN_FILL_MS) return { status: "too_fast" };
  if (typeof input.project !== "string" || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(input.project) || input.project.length > 60) return { status: "invalid" };
  const found = (await getProject(lang, input.project)).project;
  if (!found?.funding || found.funding.state !== "active" || found.funding.status !== "open") return { status: "invalid" }; // only a project that is asking right now

  const v = parsed.data;
  const forwarded = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim();
  if (limited(`email:${v.email.toLowerCase()}`, 3, 10 * 60_000) || (forwarded && limited(`ip:${forwarded}`, IP_PER_HOUR, 60 * 60_000))) return { status: "rate_limited" };

  const subject = d.contactPage.form.subjects.fund;
  const phone = `+255${v.phone.replace(/^0/, "")}`;
  const mail = contactMessageEmail(lang, { name: v.name, email: v.email, subject, message: v.note || modal.defaultMessage, phone, project: `${found.title} (${found.slug})` });
  const to = process.env.CONTACT_EMAIL_TO?.trim() || siteConfig.email;
  const sent = await sendMail({ to, replyTo: v.email, ...mail });
  if (sent !== "sent") return { status: sent === "not_configured" ? "not_configured" : "failed" };
  const receipt = await sendMail({ to: v.email, ...fundingThanksEmail(lang, { project: found.title }) }); // best effort: TDSP already has the details
  return { status: "ok", receipt: receipt === "sent" };
}
