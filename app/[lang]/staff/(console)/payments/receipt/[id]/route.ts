import { getCurrentUser } from "@/lib/auth/server";
import { getPaymentReceipt } from "@/lib/data/receipt";
import { isLocale } from "@/lib/i18n/config";
import { receiptPdf } from "@/lib/pdf/receipt";

/** Staff download of TDSP's receipt for one verified payment. The database decides who may read it. */
export async function GET(_request: Request, { params }: { params: Promise<{ lang: string; id: string }> }) {
  const { lang, id } = await params;
  if (!isLocale(lang) || !/^[0-9a-f-]{36}$/i.test(id) || !(await getCurrentUser())) return new Response(null, { status: 404 });
  const receipt = await getPaymentReceipt(id);
  if (!receipt) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(receiptPdf(lang, receipt)), {
    headers: { "content-type": "application/pdf", "content-disposition": `attachment; filename="${receipt.number.replaceAll("/", "-")}.pdf"`, "cache-control": "private, no-store" },
  });
}
