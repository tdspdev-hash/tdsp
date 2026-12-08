import "server-only";
import type { Locale } from "@/lib/i18n/config";
import type { JobCategory } from "./config";

/**
 * DEMONSTRATION employers for the Ajira layout. Fictional, described by type only: no real names, websites, phone
 * numbers or emails, and TDSP has verified none of them. A Supabase `employers` table would return the same shape.
 */
export type Employer = { id: string; slug: string; name: string; description: string; industry: string; location: string; icon: JobCategory; website: null; contact: null };
type T = [sw: string, en: string];
type Seed = [slug: string, icon: JobCategory, name: T, description: T, industry: T, location: T];

const E: Seed[] = [
  ["agri-dev", "agribusiness", ["Shirika la maendeleo ya kilimo", "An agricultural development organisation"], ["Taasisi inayojihusisha na kukuza kilimo endelevu, huduma za ugani na maendeleo ya wakulima.", "An organisation promoting sustainable farming, extension services and farmer development."], ["Maendeleo ya kilimo", "Agricultural development"], ["Arusha na Dar es Salaam", "Arusha and Dar es Salaam"]],
  ["livestock", "livestock", ["Kituo cha ufugaji na kikundi cha wafugaji", "A livestock centre and farmers' group"], ["Kituo na kikundi kinachotunza mifugo, maziwa na afya ya wanyama.", "A centre and group caring for livestock, dairy and animal health."], ["Mifugo na maziwa", "Livestock and dairy"], ["Dodoma na Arusha", "Dodoma and Arusha"]],
  ["processor", "processing", ["Mchakataji wa mazao na biashara ya kilimo", "A crop processor and agribusiness"], ["Biashara inayosindika mazao na kuuza bidhaa za kilimo.", "A business processing crops and selling farm products."], ["Usindikaji na mauzo", "Processing and sales"], ["Morogoro na Dar es Salaam", "Morogoro and Dar es Salaam"]],
  ["institute", "ict", ["Taasisi ya maendeleo na utafiti", "A development and research institute"], ["Taasisi inayosaidia utafiti wa kilimo, mifumo ya TEHAMA na mafunzo kazini.", "An institute supporting agricultural research, ICT systems and work placements."], ["Utafiti na TEHAMA", "Research and ICT"], ["Dodoma na Dar es Salaam", "Dodoma and Dar es Salaam"]],
  ["training", "education", ["Kituo cha mafunzo na shirika la kijamii", "A training centre and community organisation"], ["Kituo kinachoendesha mafunzo ya ujasiriamali na shughuli za jamii vijijini.", "A centre running entrepreneurship training and rural community activities."], ["Elimu na jamii", "Education and community"], ["Mbeya na Iringa", "Mbeya and Iringa"]],
  ["aqua", "fisheries", ["Kikundi cha wafugaji samaki", "A fish-farming group"], ["Kikundi kinachofuga samaki kwenye mabwawa.", "A group farming fish in ponds."], ["Ufugaji wa samaki", "Aquaculture"], ["Mwanza", "Mwanza"]],
  ["contractor", "engineering", ["Mkandarasi wa kilimo", "An agricultural contractor"], ["Mkandarasi anayefunga na kukarabati mifumo ya umwagiliaji.", "A contractor installing and repairing irrigation systems."], ["Umwagiliaji na ufundi", "Irrigation and engineering"], ["Kilimanjaro", "Kilimanjaro"]],
];

export function demoEmployers(lang: Locale): Employer[] {
  const i = lang === "sw" ? 0 : 1;
  return E.map(([slug, icon, name, description, industry, location]) => ({ id: `emp-${slug}`, slug, icon, name: name[i], description: description[i], industry: industry[i], location: location[i], website: null, contact: null }));
}
export function employerFor(slug: string, lang: Locale): Employer {
  return demoEmployers(lang).find((e) => e.slug === slug)!;
}
