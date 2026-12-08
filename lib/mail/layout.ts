import type { Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { siteConfig } from "@/lib/site-config";
import { EMAIL_ASSETS, type EmailAssetName } from "./assets";

/**
 * The TDSP email design system. Every TDSP email is assembled from these parts, so the header, footer, colours,
 * type and spacing are identical everywhere (master design: docs/email-design/TDSP-email-reference.png).
 * Email-client rules: table layout, inline styles, no scripts, no external stylesheets. Every picture has alt text and
 * a green fallback colour and all message wording is live text, so the email stays readable with images off.
 */
export const COLORS = { forest: "#0b3d22", brand: "#0a7a2f", gold: "#f4b400", soft: "#e6f4ea", cream: "#fff6d6", ink: "#1b2a21", muted: "#55665c", line: "#d6e0d9", page: "#e8f3ec" } as const;
const FONT = "'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif";

export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/**
 * Where a picture comes from. With EMAIL_IMAGE_BASE_URL (an https folder holding the files in lib/mail/assets.ts) the
 * email links to it, like a web page: nothing is attached. Without it, the picture travels inside the message (cid).
 */
const source = (name: EmailAssetName) => {
  const base = process.env.EMAIL_IMAGE_BASE_URL?.trim().replace(/\/+$/, "");
  return base && base.startsWith("https://") ? `${base}/${EMAIL_ASSETS[name].filename}` : `cid:${name}`;
};
const cid = (name: EmailAssetName, w: number, h: number, alt: string, style = "") =>
  `<img src="${esc(source(name))}" width="${w}" height="${h}" alt="${esc(alt)}" style="display:block;border:0;outline:none;text-decoration:none;${style}">`;

/** Same for every email: the logo and full organisation name on the green landscape header (no project or farming line: TDSP serves every category). */
export function emailHeader(lang: Locale): string {
  const d = getDictionary(lang);
  return `<tr><td bgcolor="${COLORS.forest}" style="background:${COLORS.forest};line-height:0;font-size:0;">${cid("header", 560, 150, d.nav.orgDisplay, `width:100%;height:auto;max-width:560px;color:#ffffff;font:700 18px ${FONT};`)}</td></tr>`;
}

/** Greeting, heading and the one-sentence explanation. */
export function emailTitle(p: { hello: string; title: string; lead: string }): string {
  return `<tr><td class="pad" style="padding:8px 36px 4px;font-family:${FONT};color:${COLORS.ink};">
<div style="font-size:19px;line-height:1.3;color:${COLORS.ink};margin:0 0 8px;">${esc(p.hello)}</div>
<h1 class="h1" style="margin:0 0 12px;font-size:32px;line-height:1.15;font-weight:800;color:${COLORS.forest};">${esc(p.title)}</h1>
<p style="margin:0 0 20px;font-size:17px;line-height:1.5;color:${COLORS.ink};">${esc(p.lead)}</p>
</td></tr>`;
}

/** The code, one digit per box, with the expiry line. The code is whatever was generated: nothing is hard-coded. */
export function emailCodeBlock(p: { label: string; code: string; expires: string }): string {
  const digits = [...p.code].map((ch) => `<td class="digit" width="40" height="52" align="center" style="width:40px;height:52px;background:#ffffff;border:1px solid ${COLORS.line};border-radius:10px;font-family:${FONT};font-size:28px;font-weight:800;color:${COLORS.forest};line-height:52px;">${esc(ch)}</td>`);
  return `<tr><td class="pad" style="padding:0 28px 8px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${COLORS.soft};border-radius:18px;"><tr><td align="center" style="padding:22px 8px 20px;">
<div style="font-family:${FONT};font-size:14px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:${COLORS.forest};margin-bottom:14px;">${esc(p.label)}</div>
<table role="presentation" cellpadding="0" cellspacing="0" align="center"><tr>${digits.join('<td width="6" style="width:6px;font-size:0;">&nbsp;</td>')}</tr></table>
<table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin-top:14px;"><tr>
<td valign="middle" style="padding-right:8px;line-height:0;">${cid("icon-clock", 22, 22, "")}</td>
<td valign="middle" style="font-family:${FONT};font-size:15px;color:${COLORS.ink};">${esc(p.expires)}</td></tr></table>
</td></tr></table></td></tr>`;
}

/** The yellow safety notice (shield, bold line, one explanatory line). */
export function emailAlert(p: { title: string; text: string }): string {
  return `<tr><td class="pad" style="padding:12px 28px 4px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${COLORS.cream};border-radius:14px;"><tr>
<td width="64" valign="middle" align="center" style="padding:14px 0 14px 14px;line-height:0;">${cid("icon-shield", 40, 40, "")}</td>
<td valign="middle" style="padding:14px 16px 14px 10px;font-family:${FONT};color:${COLORS.ink};"><div style="font-size:17px;font-weight:800;color:${COLORS.forest};line-height:1.3;">${esc(p.title)}</div><div style="font-size:15px;line-height:1.4;margin-top:2px;">${esc(p.text)}</div></td>
</tr></table></td></tr>`;
}

/** Labelled facts (who, which address, which subject). Values are text from a person: always escaped. */
export function emailDetails(rows: { label: string; value: string; mailto?: string }[]): string {
  const cells = rows.map((r) => `<tr><td valign="top" align="left" width="1%" style="width:1%;text-align:left;padding:6px 16px 6px 0;font-family:${FONT};font-size:13px;font-weight:800;letter-spacing:.5px;text-transform:uppercase;color:${COLORS.brand};white-space:nowrap;">${esc(r.label)}</td><td valign="top" align="left" style="text-align:left;padding:6px 0;font-family:${FONT};font-size:16px;line-height:1.4;color:${COLORS.ink};word-break:break-word;">${r.mailto ? `<a href="mailto:${esc(r.mailto)}" style="color:${COLORS.forest};font-weight:700;">${esc(r.value)}</a>` : esc(r.value)}</td></tr>`);
  return `<tr><td class="pad" style="padding:0 36px 4px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid ${COLORS.line};">${cells.join("")}</table></td></tr>`;
}

/** A person's own words in a soft green box. Escaped; line breaks are kept. */
export function emailMessageBox(p: { label: string; text: string }): string {
  return `<tr><td class="pad" style="padding:8px 28px 8px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${COLORS.soft};border-radius:18px;"><tr><td style="padding:18px 20px;font-family:${FONT};color:${COLORS.ink};">
<div style="font-size:13px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:${COLORS.forest};margin-bottom:8px;">${esc(p.label)}</div>
<div style="font-size:16px;line-height:1.55;word-break:break-word;">${esc(p.text).replace(/\r?\n/g, "<br>")}</div>
</td></tr></table></td></tr>`;
}

/** A centred small line: "if this was not you", "automated message". */
export function emailNote(text: string): string {
  return `<tr><td class="pad" style="padding:14px 36px 6px;font-family:${FONT};font-size:15px;line-height:1.5;color:${COLORS.muted};text-align:center;">${esc(text)}</td></tr>`;
}

/**
 * Contact row (phone numbers and email, copied from lib/site-config.ts) above the green footer picture with the
 * organisation name. No website is shown until TDSP has one (the domain is not bought yet).
 */
export function emailFooter(lang: Locale): string {
  const d = getDictionary(lang);
  const phones = siteConfig.phones.map((p) => `<div style="white-space:nowrap;">${esc(p.display)}</div>`).join("");
  const item = (icon: EmailAssetName, inner: string) => `<td class="stack" valign="middle" align="center" style="padding:6px 14px;"><table role="presentation" align="center" cellpadding="0" cellspacing="0"><tr><td valign="middle" style="padding-right:10px;line-height:0;">${cid(icon, 36, 36, "")}</td><td valign="middle" style="font-family:${FONT};font-size:15px;line-height:1.35;color:${COLORS.ink};">${inner}</td></tr></table></td>`;
  return `<tr><td style="padding:18px 20px 16px;"><div style="border-top:1px solid ${COLORS.line};height:1px;line-height:1px;font-size:0;margin:0 0 14px;">&nbsp;</div>
<table role="presentation" align="center" cellpadding="0" cellspacing="0"><tr>${item("icon-phone", phones)}${item("icon-mail", `<a href="mailto:${esc(siteConfig.email)}" style="color:${COLORS.ink};text-decoration:none;">${esc(siteConfig.email)}</a>`)}</tr></table></td></tr>
<tr><td bgcolor="${COLORS.forest}" style="background:${COLORS.forest};line-height:0;font-size:0;">${cid("footer", 560, 75, `${d.nav.orgDisplay} (TDSP)`, `width:100%;height:auto;max-width:560px;color:#ffffff;font:700 14px ${FONT};`)}</td></tr>`;
}

/** The whole email: pale-green page, rounded white card, then the parts given in `body` between header and footer. */
export function emailLayout(p: { lang: Locale; title: string; preheader: string; body: string }): string {
  return `<!doctype html>
<html lang="${p.lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(p.title)}</title>
<style>
@media only screen and (min-width:481px){.digit{width:50px!important;height:62px!important;line-height:62px!important;font-size:34px!important}}
@media only screen and (max-width:480px){.pad{padding-left:20px!important;padding-right:20px!important}.h1{font-size:27px!important}.stack{display:block!important;width:100%!important;box-sizing:border-box}}
</style></head>
<body style="margin:0;padding:0;background:${COLORS.page};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${COLORS.page};">${esc(p.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${COLORS.page};"><tr><td align="center" style="padding:24px 10px;">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="width:100%;max-width:560px;background:#ffffff;border-radius:20px;overflow:hidden;">
${emailHeader(p.lang)}
${p.body}
${emailFooter(p.lang)}
</table></td></tr></table></body></html>`;
}
