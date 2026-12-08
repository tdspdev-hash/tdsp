import "server-only";
import { demoDataOn } from "@/lib/demo-data/gate";
import type { Locale } from "@/lib/i18n/config";
import type { DocCategory, DocType, DocVisibility, MemberDocument } from "./config";

/**
 * DEMONSTRATION documents for the Nyaraka layout. Invented: not TDSP publications, with no real file behind any row.
 * Needs the explicit opt-in TDSP_DEMO_DOCUMENTS=1 and is refused whenever VERCEL_ENV is "production".
 */
export const demoDocumentsEnabled = () => demoDataOn("DOCUMENTS");

type Seed = [DocCategory, DocVisibility, DocType, number, string, string, string, string, string];
// [category, visibility, type, size KB, date, sw title, sw description, en title, en description]
const S: Seed[] = [
  ["policy", "public", "pdf", 1800, "2026-11-28", "Katiba ya TDSP (Toleo la 2026)", "Katiba na kanuni za uendeshaji wa TDSP.", "TDSP Constitution (2026 edition)", "Constitution and operating rules of TDSP."],
  ["policy", "members", "pdf", 1200, "2026-11-26", "Mwongozo wa Uanachama", "Mwongozo wa kujiunga na uanachama wa TDSP.", "Membership Guide", "Guide to joining and keeping TDSP membership."],
  ["forms", "public", "docx", 320, "2026-11-24", "Fomu ya Maombi ya Uanachama", "Fomu rasmi ya kuomba uanachama.", "Membership Application Form", "The official form to apply for membership."],
  ["reports", "members", "pdf", 4600, "2026-11-20", "Ripoti ya Miradi 2025", "Taarifa ya utekelezaji wa miradi kwa mwaka 2025.", "Projects Report 2025", "Report on project delivery in 2025."],
  ["resources", "public", "pdf", 2900, "2026-11-18", "Mwongozo wa Mafunzo ya Wakulima", "Nyenzo za kujifunza kilimo bora na mnyororo wa thamani.", "Farmer Training Guide", "Learning material on better farming and value chains."],
  ["publications", "public", "pdf", 2100, "2026-11-16", "Jarida la TDSP: Toleo la Novemba", "Habari na makala za mwezi.", "TDSP Newsletter: November Issue", "News and articles of the month."],
  ["forms", "public", "docx", 180, "2026-11-12", "Fomu ya Ombi la Huduma", "Fomu ya kuomba huduma za TDSP.", "Service Request Form", "Form to request a TDSP service."],
  ["reports", "public", "pdf", 5200, "2026-11-08", "Ripoti ya Mwaka 2025", "Muhtasari wa shughuli za mwaka.", "Annual Report 2025", "Summary of the year's activities."],
  ["policy", "public", "pdf", 540, "2026-11-02", "Sera ya Faragha ya Taarifa", "Jinsi taarifa za wanachama zinavyolindwa.", "Data Privacy Policy", "How member information is protected."],
  ["forms", "members", "docx", 150, "2026-10-30", "Fomu ya Kuacha Uanachama", "Fomu ya kuomba kuacha uanachama.", "Membership Withdrawal Form", "Form to request leaving membership."],
  ["reports", "members", "xlsx", 410, "2026-10-26", "Ripoti ya Uanachama: Robo ya Tatu", "Takwimu za uanachama za robo ya tatu.", "Membership Report: Third Quarter", "Third-quarter membership figures."],
  ["resources", "public", "xlsx", 120, "2026-10-24", "Orodha ya Ukaguzi wa Ubora", "Orodha ya kukagua ubora wa mazao.", "Quality Checklist", "Checklist for checking produce quality."],
  ["policy", "public", "pdf", 610, "2026-10-22", "Sera ya Ulinzi wa Wanachama", "Hatua za kulinda haki za wanachama.", "Member Protection Policy", "Steps that protect members' rights."],
  ["reports", "public", "pdf", 2300, "2026-10-18", "Ripoti ya Mafunzo 2026", "Muhtasari wa mafunzo yaliyofanyika.", "Training Report 2026", "Summary of training delivered."],
  ["publications", "public", "pdf", 2000, "2026-10-16", "Jarida la TDSP: Toleo la Oktoba", "Habari na makala za mwezi.", "TDSP Newsletter: October Issue", "News and articles of the month."],
  ["forms", "public", "docx", 170, "2026-10-14", "Fomu ya Kubadilisha Taarifa", "Fomu ya kusasisha taarifa za mwanachama.", "Change of Details Form", "Form to update member details."],
  ["resources", "public", "docx", 300, "2026-10-10", "Kiolezo cha Mpango wa Biashara", "Kiolezo cha kuandaa mpango wa biashara.", "Business Plan Template", "Template for preparing a business plan."],
  ["publications", "public", "pdf", 1500, "2026-10-08", "Makala ya Mafanikio ya Wakulima", "Hadithi za wakulima wanachama.", "Farmer Success Stories", "Stories from member farmers."],
  ["policy", "public", "pdf", 880, "2026-10-05", "Mwongozo wa Maadili", "Maadili ya kazi kwa wanachama na wafanyakazi.", "Code of Conduct", "Working principles for members and staff."],
  ["forms", "public", "pdf", 260, "2026-10-01", "Fomu ya Maombi ya Mafunzo", "Fomu ya kujiandikisha kwa mafunzo.", "Training Application Form", "Form to register for training."],
  ["reports", "members", "pdf", 1900, "2026-09-30", "Ripoti ya Fedha 2025", "Taarifa ya mapato na matumizi.", "Financial Report 2025", "Statement of income and spending."],
  ["resources", "public", "xlsx", 110, "2026-09-28", "Kiolezo cha Bajeti ya Shamba", "Kiolezo cha kupanga bajeti ya shamba.", "Farm Budget Template", "Template for planning a farm budget."],
  ["forms", "public", "docx", 140, "2026-09-25", "Fomu ya Maoni na Malalamiko", "Fomu ya kutoa maoni au malalamiko.", "Feedback and Complaints Form", "Form for feedback or complaints."],
  ["publications", "public", "pdf", 1100, "2026-09-22", "Kijitabu cha Huduma za TDSP", "Maelezo mafupi ya huduma za TDSP.", "TDSP Services Booklet", "Short description of TDSP services."],
  ["policy", "members", "docx", 210, "2026-09-18", "Kanuni za Mikutano", "Taratibu za mikutano ya wanachama.", "Meeting Procedures", "Procedures for member meetings."],
  ["resources", "public", "pdf", 2200, "2026-09-15", "Mwongozo wa Uhifadhi wa Mazao", "Mbinu za kuhifadhi mazao baada ya mavuno.", "Post-harvest Storage Guide", "Methods for storing produce after harvest."],
  ["reports", "public", "pdf", 3100, "2026-09-12", "Ripoti ya Tathmini ya Athari", "Tathmini ya matokeo ya shughuli za TDSP.", "Impact Assessment Report", "Assessment of the results of TDSP activities."],
  ["forms", "members", "xlsx", 95, "2026-09-10", "Fomu ya Uhakiki wa Biashara", "Fomu ya kuhakiki taarifa za biashara.", "Business Verification Form", "Form to verify business details."],
  ["publications", "members", "pdf", 700, "2026-09-05", "Taarifa kwa Wanachama: Robo ya Tatu", "Taarifa za ndani kwa wanachama.", "Member Update: Third Quarter", "Internal updates for members."],
  ["resources", "public", "pdf", 1700, "2026-09-02", "Mwongozo wa Masoko ya Mazao", "Kuelewa soko na ubora wa bidhaa.", "Produce Marketing Guide", "Understanding markets and product quality."],
  ["forms", "public", "docx", 230, "2026-08-29", "Fomu ya Usajili wa Kikundi", "Fomu ya kusajili kikundi cha wakulima.", "Group Registration Form", "Form to register a farmers' group."],
  ["resources", "members", "xlsx", 90, "2026-08-25", "Kiolezo cha Kumbukumbu za Shamba", "Kiolezo cha kutunza kumbukumbu za shamba.", "Farm Records Template", "Template for keeping farm records."],
  ["reports", "members", "xlsx", 380, "2026-08-20", "Ripoti ya Masoko 2025", "Takwimu za masoko ya wanachama.", "Markets Report 2025", "Member market figures."],
  ["publications", "members", "pdf", 2600, "2026-08-15", "Kitabu cha Mazoezi Bora", "Mazoezi bora ya wanachama.", "Good Practice Handbook", "Good practice from members."],
  ["resources", "public", "pdf", 3400, "2026-11-04", "Mwongozo wa Kilimo Hai", "Misingi ya kilimo hai.", "Organic Farming Guide", "Basics of organic farming."],
  ["resources", "members", "pdf", 1400, "2026-08-10", "Mwongozo wa Ushauri wa Kitaalamu", "Jinsi ya kupata ushauri wa kitaalamu.", "Professional Advice Guide", "How to get professional advice."],
];

export const demoDocuments = (lang: Locale): MemberDocument[] =>
  S.map(([category, visibility, type, sizeKb, addedOn, ts, ds, te, de], i) => ({
    id: `demo-${String(i + 1).padStart(2, "0")}`, title: lang === "sw" ? ts : te, description: lang === "sw" ? ds : de, category, visibility, type, sizeKb, addedOn,
  }));
