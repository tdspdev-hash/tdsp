import "server-only";
import { statSync } from "node:fs";
import path from "node:path";
import type { Locale } from "@/lib/i18n/config";
import type { DocCategory, DocType, DocVisibility, MemberDocument } from "./config";

/**
 * REAL TDSP files supplied by the client (docs/files sent /), offered to signed-in members in local design mode only.
 * Opt-in: TDSP_DEMO_REAL_FILES=1 (and never when VERCEL_ENV is "production"). The folder is local and git-ignored, so nothing
 * is published or committed; the files are streamed by a route that requires an active membership.
 * Curated list: ONLY organisational documents and blank forms. Deliberately NOT offered: TIN, national ID, certificate,
 * financial and procurement files, internal workbooks, the commercial proposal, the export guide (unverified claims) and duplicates.
 * Titles come from the file names; descriptions say only what the file is. Whether TDSP approves each for members is still open (docs 15).
 */
export const realFilesOn = () => process.env.VERCEL_ENV !== "production" && process.env.TDSP_DEMO_REAL_FILES === "1";
const DIR = path.join(process.cwd(), "docs", "files sent ");

type F = [id: string, file: string, category: DocCategory, visibility: DocVisibility, sw: [string, string], en: [string, string]];
const FILES: F[] = [
  ["katiba", "CONSTITUTION TDSP KATIBA.pdf", "policy", "public", ["Katiba ya TDSP", "Katiba ya shirika."], ["TDSP Constitution", "The organisation's constitution."]],
  ["wasifu", "TDSP Official Organizational profile.pdf", "publications", "public", ["Wasifu Rasmi wa TDSP", "Wasifu wa shirika."], ["TDSP Official Organisational Profile", "Profile of the organisation."]],
  ["fomu-1", "FOMU NO 1 YA KUJIUNGA TDSP2026.pdf", "forms", "public", ["Fomu Na. 1 ya Kujiunga na TDSP 2026", "Fomu ya kuomba uanachama."], ["Form No. 1: Joining TDSP 2026", "Membership application form."]],
  ["fomu-4", "TDSP_Kifurushi_Fomu_4_Ada_Michango_Misamaha.pdf", "forms", "members", ["Kifurushi cha Fomu 4: Ada, Michango na Misamaha", "Fomu za ada, michango na misamaha."], ["Form Package 4: Fees, Contributions and Exemptions", "Forms for fees, contributions and exemptions."]],
  ["fomu-mkulima", "FOMU YA MKULIMA0001-1.pdf", "forms", "members", ["Fomu ya Mkulima", "Fomu ya taarifa za mkulima."], ["Farmer Form", "Farmer information form."]],
  ["waraka-2", "WARAKA NO 2 TDSP FARMERS VALUE CHAIN.pdf", "publications", "members", ["Waraka Na. 2: TDSP Farmers Value Chain", "Waraka wa mfumo."], ["Circular No. 2: TDSP Farmers Value Chain", "Circular on the platform."]],
  ["mwongozo-wakulima", "TDSP_Mwongozo_Wakulima_na_Wadau.pdf", "resources", "members", ["Mwongozo wa Wakulima na Wadau", "Mwongozo kwa wakulima na wadau."], ["Guide for Farmers and Stakeholders", "Guide for farmers and stakeholders."]],
  ["sdgs", "TDSP_Sustainable_Development_Partnership_Framework_SDGs_EN.docx", "publications", "members", ["Mfumo wa Ushirikiano wa Maendeleo Endelevu (SDGs)", "Mfumo wa ushirikiano, kwa Kiingereza."], ["Sustainable Development Partnership Framework (SDGs)", "Partnership framework."]],
  ["ushirikiano", "FILE 31-PARTNERSHIP& STAKEHOLDERS ENGAGEMENT TEMPLETES.pdf", "resources", "members", ["Violezo vya Ushirikiano na Wadau", "Violezo vya kushirikiana na wadau."], ["Partnership and Stakeholder Engagement Templates", "Templates for engaging partners and stakeholders."]],
  ["mikopo", "FILE 25- CREDIT READINESS & FINANCIAL LINKAGE ASSESSMENT TOOLKIT.pdf", "resources", "members", ["Zana ya Tathmini ya Utayari wa Mikopo na Uunganishaji wa Kifedha", "Zana ya tathmini; TDSP haitoi mikopo."], ["Credit Readiness and Financial Linkage Assessment Toolkit", "Assessment toolkit; TDSP does not lend."]],
  ["scale-up", "FILE 1 .0 TDSP SCALE-UP READINESS WORKBOOK & DASHBOARD.pdf", "resources", "members", ["Kitabu cha Tathmini ya Utayari wa Kukua", "Kitabu cha kazi cha tathmini."], ["Scale-Up Readiness Workbook", "Assessment workbook."]],
  ["vicoba-hisa", "KITABU HISA VIKOBA NO1.pdf", "resources", "members", ["Kitabu cha Hisa cha VICOBA", "Kitabu cha kumbukumbu za hisa."], ["VICOBA Shares Book", "Record book for shares."]],
  ["vicoba-leja", "LEJA VICOBA.pdf", "resources", "members", ["Leja ya VICOBA", "Leja ya kumbukumbu za kikundi."], ["VICOBA Ledger", "Group record ledger."]],
  ["mwongozo-app", "KITABU CHA MWONGOZO WA MAREKEBISHO YA APP YA TDSP NO.2.pdf", "publications", "members", ["Kitabu cha Mwongozo wa Marekebisho ya App ya TDSP Na. 2", "Mwongozo wa marekebisho ya mfumo."], ["TDSP App Revision Guide No. 2", "Guide to revisions of the platform."]],
];

const typeOf = (f: string): DocType => (f.endsWith(".docx") ? "docx" : f.endsWith(".xlsx") ? "xlsx" : "pdf");

export function realDocuments(lang: Locale): MemberDocument[] {
  const out: MemberDocument[] = [];
  for (const [id, file, category, visibility, sw, en] of FILES) {
    try {
      const st = statSync(path.join(DIR, file));
      const [title, description] = lang === "sw" ? sw : en;
      out.push({ id: `file-${id}`, title, description, category, visibility, type: typeOf(file), sizeKb: Math.max(1, Math.round(st.size / 1024)), addedOn: st.mtime.toISOString().slice(0, 10), fileUrl: `/${lang}/member/documents/file/${id}` });
    } catch { /* file not present on this machine: not listed */ }
  }
  return out;
}

export function realFilePath(id: string): { full: string; name: string } | null {
  const f = FILES.find((x) => x[0] === id);
  return f ? { full: path.join(DIR, f[1]), name: f[1] } : null;
}
