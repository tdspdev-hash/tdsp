import "server-only";
import { demoDataOn } from "@/lib/demo-data/gate";
import type { Locale } from "@/lib/i18n/config";
import { employerFor } from "./employers";
import type { JobCategory, JobLevel, JobType, Vacancy } from "./config";

/**
 * DEMONSTRATION vacancies for the Ajira layout. Fictional: employers are described by type only (no names, contacts or
 * links), nothing is written to Supabase, and TDSP has verified none of them. Needs TDSP_DEMO_JOBS=1 (or TDSP_DEMO_DATA=1)
 * and is refused whenever VERCEL_ENV is "production". Every vacancy is open to all member categories.
 */
export const demoJobsEnabled = () => demoDataOn("JOBS");

type T = [sw: string, en: string];
type Seed = [id: string, cat: JobCategory, type: JobType, region: string, posted: string, deadline: string, title: T, employer: T, summary: T, duties: [T, T, T], reqs: [T, T, T], level: JobLevel, skills: [T, T, T]];

const S: Seed[] = [
  ["afisa-ugani-kilimo", "agribusiness", "fulltime", "Arusha", "2026-12-01", "2026-12-28", ["Afisa Ugani wa Kilimo", "Agricultural Extension Officer"], ["Shirika la maendeleo ya kilimo", "An agricultural development organisation"],
    ["Kutoa ushauri wa kilimo bora kwa vikundi vya wakulima.", "Advising farmer groups on good agricultural practice."],
    [["Kutembelea vikundi vya wakulima", "Visit farmer groups"], ["Kuandaa mafunzo ya vitendo", "Prepare practical training"], ["Kuandika ripoti za kila mwezi", "Write monthly reports"]],
    [["Diploma ya kilimo au inayolingana", "Diploma in agriculture or equivalent"], ["Uzoefu wa miaka 2 shambani", "2 years' field experience"], ["Kuongea Kiswahili na Kiingereza", "Spoken Kiswahili and English"]], "mid", [["Ushauri wa kilimo", "Farm advisory"], ["Mawasiliano", "Communication"], ["Kuandika ripoti", "Report writing"]]],
  ["msaidizi-wa-mifugo", "livestock", "contract", "Dodoma", "2026-11-28", "2026-12-20", ["Msaidizi wa Mifugo", "Livestock Assistant"], ["Kituo cha ufugaji", "A livestock centre"],
    ["Kusaidia utunzaji na afya ya mifugo kituoni.", "Supporting the care and health of livestock at the centre."],
    [["Kulisha na kufuatilia mifugo", "Feed and monitor animals"], ["Kuweka kumbukumbu za chanjo", "Keep vaccination records"], ["Kusaidia wataalamu wa mifugo", "Assist veterinary staff"]],
    [["Cheti cha mifugo", "Certificate in animal health"], ["Uwezo wa kufanya kazi kwa bidii", "Ability to work hard"], ["Uzoefu ni faida", "Experience is an advantage"]], "entry", [["Afya ya mifugo", "Animal health"], ["Kulisha mifugo", "Feeding"], ["Kumbukumbu", "Record keeping"]]],
  ["msimamizi-usindikaji-mazao", "processing", "fulltime", "Morogoro", "2026-11-25", "2026-12-18", ["Msimamizi wa Usindikaji wa Mazao", "Crop Processing Supervisor"], ["Mchakataji wa mazao", "A crop processor"],
    ["Kusimamia mstari wa usindikaji na ubora wa bidhaa.", "Supervising the processing line and product quality."],
    [["Kusimamia timu ya wafanyakazi", "Supervise a team of workers"], ["Kukagua ubora wa bidhaa", "Check product quality"], ["Kutunza usafi wa eneo la kazi", "Maintain workplace hygiene"]],
    [["Diploma ya usindikaji wa chakula", "Diploma in food processing"], ["Uzoefu wa miaka 3", "3 years' experience"], ["Ujuzi wa usalama wa chakula", "Food-safety knowledge"]], "senior", [["Usalama wa chakula", "Food safety"], ["Uongozi wa timu", "Team leadership"], ["Udhibiti wa ubora", "Quality control"]]],
  ["afisa-masoko-mauzo", "sales", "fulltime", "Dar es Salaam", "2026-11-22", "2026-12-15", ["Afisa Masoko na Mauzo", "Marketing and Sales Officer"], ["Kampuni ya biashara ya kilimo", "An agribusiness firm"],
    ["Kutafuta wateja na kukuza mauzo ya bidhaa za kilimo.", "Finding customers and growing sales of farm products."],
    [["Kutembelea wateja", "Visit customers"], ["Kuandaa ripoti za mauzo", "Prepare sales reports"], ["Kujenga mahusiano na wakulima", "Build relationships with farmers"]],
    [["Shahada au diploma ya biashara", "Degree or diploma in business"], ["Uzoefu wa mauzo", "Sales experience"], ["Leseni ya udereva ni faida", "A driving licence is an advantage"]], "junior", [["Mauzo", "Sales"], ["Kujenga mahusiano", "Relationship building"], ["Ripoti za mauzo", "Sales reporting"]]],
  ["fundi-tehama-msaada", "ict", "contract", "Dar es Salaam", "2026-11-20", "2026-12-22", ["Fundi wa TEHAMA wa Msaada", "ICT Support Technician"], ["Taasisi ya maendeleo", "A development institution"],
    ["Kusaidia kompyuta, mtandao na mifumo ya ofisi.", "Supporting computers, network and office systems."],
    [["Kutatua matatizo ya kompyuta", "Fix computer problems"], ["Kutunza mtandao wa ofisi", "Maintain the office network"], ["Kuwafundisha watumiaji", "Train users"]],
    [["Diploma ya TEHAMA", "Diploma in ICT"], ["Uzoefu wa mwaka 1", "1 year's experience"], ["Ujuzi wa mawasiliano", "Communication skills"]], "junior", [["Mitandao", "Networking"], ["Msaada kwa watumiaji", "User support"], ["Kompyuta", "Computers"]]],
  ["mkufunzi-ujasiriamali", "education", "parttime", "Mbeya", "2026-11-18", "2026-12-12", ["Mkufunzi wa Ujasiriamali", "Entrepreneurship Trainer"], ["Kituo cha mafunzo", "A training centre"],
    ["Kuendesha mafunzo mafupi ya ujasiriamali kwa vijana.", "Running short entrepreneurship courses for young people."],
    [["Kuandaa masomo", "Prepare lessons"], ["Kuendesha vipindi vya mafunzo", "Deliver training sessions"], ["Kutathmini washiriki", "Assess participants"]],
    [["Shahada ya biashara au elimu", "Degree in business or education"], ["Uzoefu wa kufundisha", "Teaching experience"], ["Uwezo wa kuongea mbele ya watu", "Public-speaking ability"]], "mid", [["Kufundisha", "Teaching"], ["Ujasiriamali", "Entrepreneurship"], ["Kuongea mbele ya watu", "Public speaking"]]],
  ["mjitolea-mafunzo-jamii", "community", "volunteer", "Iringa", "2026-11-15", "2026-12-30", ["Mjitolea wa Mafunzo ya Jamii", "Community Training Volunteer"], ["Shirika la kijamii", "A community organisation"],
    ["Kusaidia kuandaa mafunzo ya jamii vijijini.", "Helping to organise community training in villages."],
    [["Kuhamasisha wanajamii", "Mobilise community members"], ["Kusaidia kuandaa ukumbi na vifaa", "Help set up venues and materials"], ["Kukusanya orodha ya washiriki", "Collect participant lists"]],
    [["Elimu ya kidato cha nne au zaidi", "Form four education or above"], ["Moyo wa kujitolea", "A spirit of volunteering"], ["Kuweza kusafiri vijijini", "Able to travel to villages"]], "entry", [["Uhamasishaji", "Mobilisation"], ["Kazi ya timu", "Teamwork"], ["Mpangilio", "Organisation"]]],
  ["mafunzo-kwa-vitendo-kilimo", "agribusiness", "internship", "Dodoma", "2026-11-12", "2026-12-26", ["Mwanafunzi wa Mafunzo kwa Vitendo (Kilimo)", "Agriculture Intern"], ["Taasisi ya utafiti wa kilimo", "An agricultural research institute"],
    ["Fursa ya mafunzo kazini kwa wahitimu wapya wa kilimo.", "A work placement for recent agriculture graduates."],
    [["Kusaidia utafiti shambani", "Support field research"], ["Kukusanya na kuingiza takwimu", "Collect and enter data"], ["Kujifunza kutoka kwa wataalamu", "Learn from specialists"]],
    [["Mhitimu wa mwaka wa mwisho au mpya", "Final-year student or recent graduate"], ["Hamu ya kujifunza", "Eagerness to learn"], ["Uwezo wa kutumia kompyuta", "Basic computer skills"]], "entry", [["Utafiti wa shambani", "Field research"], ["Takwimu", "Data entry"], ["Hamu ya kujifunza", "Eagerness to learn"]]],
  ["msaidizi-ufugaji-samaki", "fisheries", "contract", "Mwanza", "2026-11-30", "2026-12-24", ["Msaidizi wa Ufugaji wa Samaki", "Fish Farming Assistant"], ["Kikundi cha wafugaji samaki", "A fish-farming group"],
    ["Kusaidia utunzaji wa mabwawa ya samaki.", "Helping to look after fish ponds."],
    [["Kulisha samaki", "Feed fish"], ["Kufuatilia ubora wa maji", "Monitor water quality"], ["Kuweka kumbukumbu za mavuno", "Record harvests"]],
    [["Cheti cha uvuvi au ufugaji samaki", "Certificate in fisheries or aquaculture"], ["Uwezo wa kufanya kazi nje", "Able to work outdoors"], ["Uzoefu ni faida", "Experience is an advantage"]], "entry",
    [["Ufugaji wa samaki", "Aquaculture"], ["Ubora wa maji", "Water quality"], ["Kumbukumbu", "Record keeping"]]],
  ["afisa-utawala-fedha", "admin", "fulltime", "Dar es Salaam", "2026-11-27", "2026-12-19", ["Afisa Utawala na Fedha", "Administration and Finance Officer"], ["Shirika la maendeleo", "A development organisation"],
    ["Kusimamia utawala wa ofisi na kumbukumbu za fedha.", "Managing office administration and financial records."],
    [["Kuandaa bajeti na ripoti", "Prepare budgets and reports"], ["Kusimamia kumbukumbu", "Manage records"], ["Kuratibu ratiba za ofisi", "Coordinate office schedules"]],
    [["Shahada ya uhasibu au utawala", "Degree in accounting or administration"], ["Uzoefu wa miaka 3", "3 years' experience"], ["Ujuzi wa Excel", "Excel skills"]], "mid",
    [["Uhasibu", "Accounting"], ["Excel", "Excel"], ["Utawala", "Administration"]]],
  ["fundi-umwagiliaji", "engineering", "temporary", "Kilimanjaro", "2026-11-24", "2026-12-17", ["Fundi wa Umwagiliaji", "Irrigation Technician"], ["Mkandarasi wa kilimo", "An agricultural contractor"],
    ["Kufunga na kukarabati mifumo ya umwagiliaji mashambani.", "Installing and repairing irrigation systems on farms."],
    [["Kufunga mabomba na pampu", "Install pipes and pumps"], ["Kukagua mifumo", "Inspect systems"], ["Kufundisha wakulima", "Train farmers"]],
    [["Cheti cha ufundi", "Technical certificate"], ["Uzoefu wa umwagiliaji", "Irrigation experience"], ["Kuweza kusafiri", "Willing to travel"]], "junior",
    [["Umwagiliaji", "Irrigation"], ["Ufundi", "Technical work"], ["Usalama kazini", "Workplace safety"]]],
  ["fundi-maziwa", "livestock", "parttime", "Arusha", "2026-11-14", "2026-12-14", ["Fundi wa Maziwa", "Dairy Technician"], ["Kikundi cha wafugaji", "A farmers' group"],
    ["Kusaidia ukamuaji na uhifadhi wa maziwa.", "Helping with milking and milk storage."],
    [["Kusimamia ukamuaji", "Supervise milking"], ["Kuhifadhi maziwa", "Store milk"], ["Kuweka kumbukumbu", "Keep records"]],
    [["Cheti cha mifugo", "Certificate in animal husbandry"], ["Uzoefu wa miaka 1", "1 year's experience"], ["Usafi", "Hygiene awareness"]], "junior",
    [["Ukamuaji", "Milking"], ["Usafi", "Hygiene"], ["Kumbukumbu", "Records"]]],
];

const EMP: Record<string, string> = {"afisa-ugani-kilimo": "agri-dev", "afisa-utawala-fedha": "agri-dev", "msaidizi-wa-mifugo": "livestock", "fundi-maziwa": "livestock", "msimamizi-usindikaji-mazao": "processor", "afisa-masoko-mauzo": "processor", "fundi-tehama-msaada": "institute", "mafunzo-kwa-vitendo-kilimo": "institute", "mkufunzi-ujasiriamali": "training", "mjitolea-mafunzo-jamii": "training", "msaidizi-ufugaji-samaki": "aqua", "fundi-umwagiliaji": "contractor"};

export function demoVacancies(lang: Locale): Vacancy[] {
  const i = lang === "sw" ? 0 : 1;
  return S.map(([id, category, type, region, postedAt, deadline, title, , summary, duties, reqs, level, skills]) => ({
    id, category, type, region, postedAt, deadline, employerSlug: EMP[id],
    title: title[i], employer: employerFor(EMP[id], lang).name, summary: summary[i],
    duties: duties.map((d) => d[i]), requirements: reqs.map((r) => r[i]),
    level, openings: (id.length % 3) + 1, skills: skills.map((k) => k[i]), salary: null,
    employerInfo: employerFor(EMP[id], lang).description,
    instructions: lang === "sw" ? "Soma sifa zinazohitajika, andaa wasifu (CV) na tuma maombi kupitia njia rasmi ya mwajiri kabla ya tarehe ya mwisho." : "Read the requirements, prepare your CV and apply through the employer's official channel before the deadline.",
    applyUrl: null,
  }));
}
