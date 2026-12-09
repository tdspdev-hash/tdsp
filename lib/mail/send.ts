import "server-only";
import { EMAIL_ASSETS, type EmailAssetName } from "./assets";
import nodemailer from "nodemailer";

export type MailResult = "sent" | "not_configured" | "failed";

/**
 * Sends one plain-text email through TDSP's own SMTP (MAIL_HOST, MAIL_PORT, MAIL_USERNAME, MAIL_PASSWORD,
 * MAIL_ENCRYPTION, MAIL_FROM_ADDRESS, MAIL_FROM_NAME). Server only. The body (it holds a code) and the credentials
 * are never logged. TDSP_MAIL_SINK_URL is for automated tests only: it posts the message there instead of using SMTP,
 * and is ignored on a Vercel production deployment.
 */
/** The pictures a message uses (cid:<name>), attached inline so they show without loading remote images. */
function inlineImages(html: string) {
  const names = [...new Set([...html.matchAll(/cid:([a-z-]+)/g)].map((m) => m[1]))].filter((n): n is EmailAssetName => n in EMAIL_ASSETS);
  // No file name on purpose: Gmail lists named inline pictures as "header.jpg" attachment chips in the inbox.
  return names.map((n) => ({ filename: false as const, content: Buffer.from(EMAIL_ASSETS[n].base64, "base64"), contentType: EMAIL_ASSETS[n].contentType, cid: n, contentDisposition: "inline" as const }));
}

export async function sendMail(msg: { to: string; subject: string; text: string; html?: string; replyTo?: string; attachments?: { filename: string; content: string; contentType: string }[] }): Promise<MailResult> {
  const sink = process.env.TDSP_MAIL_SINK_URL;
  if (sink && process.env.VERCEL_ENV !== "production") {
    try {
      const res = await fetch(sink, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(msg) });
      return res.ok ? "sent" : "failed";
    } catch {
      return "failed";
    }
  }

  const host = process.env.MAIL_HOST;
  const user = process.env.MAIL_USERNAME;
  const pass = process.env.MAIL_PASSWORD;
  const fromAddress = process.env.MAIL_FROM_ADDRESS;
  if (!host || !user || !pass || !fromAddress) return "not_configured";

  const port = Number(process.env.MAIL_PORT) || 587;
  const encryption = (process.env.MAIL_ENCRYPTION ?? "").toLowerCase();
  const secure = port === 465 || encryption === "ssl";
  try {
    const transport = nodemailer.createTransport({
      host,
      port,
      secure,
      requireTLS: !secure && encryption === "tls",
      auth: { user, pass },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    });
    // A value like "${APP_NAME}" (copied from a template, never filled in) must not reach people as the sender name.
    const configured = process.env.MAIL_FROM_NAME?.trim();
    const name = configured && !configured.includes("${") ? configured : "TDSP";
    await transport.sendMail({
      from: name ? { name, address: fromAddress } : fromAddress,
      to: msg.to,
      ...(msg.replyTo ? { replyTo: msg.replyTo } : {}),
      subject: msg.subject,
      text: msg.text,
      ...(msg.html ? { html: msg.html } : {}),
      // Attachment content arrives base64-encoded (the test sink receives it as JSON).
      attachments: [...(msg.html ? inlineImages(msg.html) : []), ...(msg.attachments ?? []).map((a) => ({ ...a, content: Buffer.from(a.content, "base64") }))],
    });
    return "sent";
  } catch (error) {
    // Only the error code: the message can echo the server address or the login.
    console.error("mail send failed", (error as { code?: string }).code ?? "unknown");
    return "failed";
  }
}
