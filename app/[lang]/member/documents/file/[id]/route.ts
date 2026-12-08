import { readFile } from "node:fs/promises";
import { requireMember } from "@/lib/auth/member";
import { demoDataOn } from "@/lib/demo-data/gate";
import { isLocale } from "@/lib/i18n/config";
import { realFilePath, realFilesOn } from "@/lib/member-documents/files";

const TYPES: Record<string, string> = { pdf: "application/pdf", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" };

/** Local design mode only: streams a curated real TDSP file to a signed-in ACTIVE member. Off (404) in production or without the opt-in. */
export async function GET(request: Request, { params }: { params: Promise<{ lang: string; id: string }> }) {
  const { lang, id } = await params;
  if (!isLocale(lang) || !demoDataOn("DOCUMENTS") || !realFilesOn()) return new Response("Not found", { status: 404 });
  const { membership } = await requireMember(lang); // signed out -> login; not a member -> account page
  if (membership.kind !== "active") return new Response("Forbidden", { status: 403 });
  const file = realFilePath(id);
  if (!file) return new Response("Not found", { status: 404 });
  try {
    const body = await readFile(file.full);
    const ext = file.name.split(".").pop() ?? "pdf";
    const download = new URL(request.url).searchParams.get("download") === "1";
    return new Response(new Uint8Array(body), { headers: { "Content-Type": TYPES[ext] ?? "application/octet-stream", "Content-Disposition": `${download || ext !== "pdf" ? "attachment" : "inline"}; filename="${encodeURIComponent(file.name)}"`, "Cache-Control": "private, no-store" } });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
