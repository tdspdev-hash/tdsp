"use server";

import { getCurrentUser } from "@/lib/auth/server";
import { getPaymentReceipt } from "@/lib/data/receipt";
import { defaultLocale } from "@/lib/i18n/config";
import { sendMail, type MailResult } from "@/lib/mail/send";
import { paymentReceiptEmail } from "@/lib/mail/templates";
import { receiptPdf } from "@/lib/pdf/receipt";

/** Emails the payer TDSP's receipt after a payment is verified. The address comes from the database; a failed email does not undo the verification. */
export async function sendPaymentReceipt(paymentId: string): Promise<MailResult | "forbidden"> {
  if (!(await getCurrentUser())) return "forbidden";
  const receipt = await getPaymentReceipt(paymentId);
  if (!receipt?.email) return "failed";
  return sendMail({
    to: receipt.email,
    ...paymentReceiptEmail(defaultLocale, receipt),
    attachments: [{ filename: `${receipt.number.replaceAll("/", "-")}.pdf`, content: receiptPdf(defaultLocale, receipt).toString("base64"), contentType: "application/pdf" }],
  });
}
