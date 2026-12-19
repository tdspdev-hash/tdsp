import type { Locale } from "@/lib/i18n/config";
import type { StaffVacancy } from "@/lib/data/staff";

/**
 * DESIGN PREVIEW DATA (UI phase, 18 Dec 2026). Every name, number and date below is invented to show the layout.
 * It is never real TDSP data and is always shown under a "Demonstration data" notice. It is replaced by database
 * records when the Projects and Jobs modules are connected (SQL proposals 0033 and 0034, not applied).
 */
export type ProjectStatus = "active" | "planning" | "completed" | "onhold";
export type DemoProject = {
  id: string; ref: string; name: string; region: string; stage: "proposal" | "review" | "approved" | "implementation" | "closed"; status: ProjectStatus;
  progress: number; target: number; received: number; deadline: string; next: string; owner: string; assignee: string; start: string; end: string;
  description: string; followup: string;
};
export const DEMO_PROJECTS: DemoProject[] = [
  { id: "demo-poultry", ref: "PRJ-DEMO-001", name: "Poultry Farming Project", region: "Dodoma", stage: "implementation", status: "active", progress: 0, target: 1_000_000, received: 0, deadline: "2027-03-31", next: "2027-01-05", owner: "Demo Owner", assignee: "Demo Staff A", start: "2025-01-01", end: "2026-12-31", description: "Increasing farmers' incomes through modern poultry keeping.", followup: "Submit training plan and beneficiary list" },
  { id: "demo-irrigation", ref: "PRJ-DEMO-002", name: "Irrigation Farming Project", region: "Morogoro", stage: "implementation", status: "active", progress: 30, target: 1_500_000, received: 450_000, deadline: "2026-12-28", next: "2026-12-28", owner: "Demo Owner", assignee: "Demo Staff B", start: "2026-02-01", end: "2027-06-30", description: "Small-scale irrigation for member farms.", followup: "Confirm site visit schedule" },
  { id: "demo-training", ref: "PRJ-DEMO-003", name: "Farmer Training Project", region: "Iringa", stage: "closed", status: "completed", progress: 100, target: 800_000, received: 800_000, deadline: "", next: "", owner: "Demo Owner", assignee: "Demo Staff A", start: "2025-06-01", end: "2026-06-30", description: "Practical training sessions for farmer groups.", followup: "" },
  { id: "demo-storage", ref: "PRJ-DEMO-004", name: "Grain Storage Project", region: "Arusha", stage: "review", status: "planning", progress: 10, target: 2_000_000, received: 0, deadline: "2027-05-30", next: "2027-01-12", owner: "Demo Owner", assignee: "Demo Staff C", start: "2027-02-01", end: "2027-12-31", description: "Shared storage to reduce post-harvest losses.", followup: "Review draft budget" },
  { id: "demo-market", ref: "PRJ-DEMO-005", name: "Market Linkage Project", region: "Mwanza", stage: "proposal", status: "planning", progress: 5, target: 600_000, received: 0, deadline: "2027-04-15", next: "2026-12-14", owner: "Demo Owner", assignee: "Demo Staff B", start: "2027-03-01", end: "2027-09-30", description: "Connecting producers with buyers.", followup: "Collect buyer list" },
  { id: "demo-dairy", ref: "PRJ-DEMO-006", name: "Dairy Cooperative Project", region: "Iringa", stage: "implementation", status: "onhold", progress: 45, target: 3_000_000, received: 900_000, deadline: "2027-02-28", next: "2027-01-20", owner: "Demo Owner", assignee: "Demo Staff C", start: "2026-03-01", end: "2027-08-31", description: "Paused while a partner is confirmed.", followup: "Call partner" },
  { id: "demo-seed", ref: "PRJ-DEMO-007", name: "Seed Bank Project", region: "Dodoma", stage: "approved", status: "planning", progress: 15, target: 700_000, received: 0, deadline: "2027-06-30", next: "2027-01-08", owner: "Demo Owner", assignee: "Demo Staff A", start: "2027-02-15", end: "2027-11-30", description: "Community seed saving and exchange.", followup: "Approve supplier quotes" },
  { id: "demo-fish", ref: "PRJ-DEMO-008", name: "Fish Pond Project", region: "Mwanza", stage: "implementation", status: "active", progress: 60, target: 1_200_000, received: 600_000, deadline: "2027-01-31", next: "2026-12-30", owner: "Demo Owner", assignee: "Demo Staff B", start: "2026-01-15", end: "2027-03-31", description: "Group fish ponds with shared training.", followup: "Inspect pond construction" },
];

export const DEMO_FOLLOWUPS = [
  { id: "f1", title: "Submit training plan and beneficiary list", project: "Poultry Farming Project", assignee: "Demo Staff A", due: "2027-01-05", priority: "high", status: "pending" },
  { id: "f2", title: "Collect buyer list", project: "Market Linkage Project", assignee: "Demo Staff B", due: "2026-12-14", priority: "urgent", status: "overdue" },
  { id: "f3", title: "Confirm site visit schedule", project: "Irrigation Farming Project", assignee: "Demo Staff B", due: "2026-12-28", priority: "normal", status: "pending" },
  { id: "f4", title: "Review draft budget", project: "Grain Storage Project", assignee: "Demo Staff C", due: "2027-01-12", priority: "normal", status: "pending" },
  { id: "f5", title: "Final report filed", project: "Farmer Training Project", assignee: "Demo Staff A", due: "2026-07-10", priority: "low", status: "completed" },
  { id: "f6", title: "Call partner", project: "Dairy Cooperative Project", assignee: "Demo Staff C", due: "2026-12-10", priority: "high", status: "overdue" },
] as const;

export const DEMO_PROPOSALS = [
  { id: "p1", title: "Beekeeping for Women's Groups", applicant: "Demo Group One", submitted: "2026-11-20", stage: "review", assignee: "Demo Staff A", updated: "2026-12-10", next: "Request budget details" },
  { id: "p2", title: "Solar Drying Equipment", applicant: "Demo Cooperative", submitted: "2026-11-02", stage: "proposal", assignee: "Demo Staff B", updated: "2026-11-25", next: "Initial screening" },
  { id: "p3", title: "Youth Horticulture Starter", applicant: "Demo Youth Network", submitted: "2026-10-15", stage: "approved", assignee: "Demo Staff C", updated: "2026-12-01", next: "Prepare agreement" },
  { id: "p4", title: "Rural Feed Mill", applicant: "Demo Farmers' Association", submitted: "2026-09-30", stage: "review", assignee: "Demo Staff A", updated: "2026-12-12", next: "Site assessment" },
] as const;

export const DEMO_DOCUMENTS = [
  { id: "d1", name: "Poultry project proposal.pdf", project: "Poultry Farming Project", type: "proposal", by: "Demo Staff A", date: "2026-11-02" },
  { id: "d2", name: "Irrigation budget.docx", project: "Irrigation Farming Project", type: "budget", by: "Demo Staff B", date: "2026-10-18" },
  { id: "d3", name: "Training final report.pdf", project: "Farmer Training Project", type: "report", by: "Demo Staff A", date: "2026-07-10" },
  { id: "d4", name: "Storage partner agreement.pdf", project: "Grain Storage Project", type: "agreement", by: "Demo Staff C", date: "2026-12-05" },
] as const;

export const DEMO_MILESTONES = [
  { id: "m1", title: "Beneficiary list confirmed", due: "2026-11-30", done: true, note: "List signed off by the group chairperson." },
  { id: "m2", title: "Training plan approved", due: "2027-01-05", done: false, note: "" },
  { id: "m3", title: "Housing construction started", due: "2027-02-15", done: false, note: "" },
] as const;

export const DEMO_HISTORY = [
  { id: "h1", when: "2026-12-12", what: "Follow-up added", who: "Demo Staff A" },
  { id: "h2", when: "2026-12-01", what: "Stage changed to Implementation", who: "Demo Owner" },
  { id: "h3", when: "2026-11-02", what: "Project created", who: "Demo Owner" },
] as const;

export const DEMO_EMPLOYERS = [
  { id: "e1", name: "Agricultural Dev. Org.", org: "NGO", contact: "demo-contact-1@example.invalid", region: "Arusha", vacancies: 2, status: "active" },
  { id: "e2", name: "Lake Fish Group", org: "Cooperative", contact: "demo-contact-2@example.invalid", region: "Mwanza", vacancies: 1, status: "active" },
  { id: "e3", name: "Farmers' Group", org: "Community group", contact: "demo-contact-3@example.invalid", region: "Dodoma", vacancies: 1, status: "active" },
  { id: "e4", name: "Agri-Processing Ltd", org: "Private business", contact: "demo-contact-4@example.invalid", region: "Morogoro", vacancies: 1, status: "inactive" },
] as const;

export const DEMO_APPLICATIONS = [
  { id: "a1", applicant: "Demo Applicant One", vacancy: "Agricultural Extension Officer", date: "2026-12-15", status: "new" },
  { id: "a2", applicant: "Demo Applicant Two", vacancy: "Fish Farming Assistant", date: "2026-12-14", status: "reviewing" },
  { id: "a3", applicant: "Demo Applicant Three", vacancy: "Livestock Assistant", date: "2026-12-12", status: "shortlisted" },
  { id: "a4", applicant: "Demo Applicant Four", vacancy: "Agricultural Extension Officer", date: "2026-12-09", status: "declined" },
] as const;

const v = (n: number, t: string, emp: string, region: string, closes: string, status: StaffVacancy["status"]): StaffVacancy => ({
  id: `demo-v${n}`, category: "agribusiness", type: "fulltime", level: "mid", region, employer: emp, openings: 1, salary: "", skills: "",
  titleSw: t, titleEn: t, summarySw: "Demonstration vacancy.", summaryEn: "Demonstration vacancy.", dutiesSw: "", dutiesEn: "", requirementsSw: "", requirementsEn: "",
  employerInfoSw: "", employerInfoEn: "", instructionsSw: "", instructionsEn: "", applyUrl: "", closesOn: closes, status, publishedAt: status === "published" ? "2026-12-01T00:00:00Z" : "", createdAt: `2026-12-${String(10 + n).padStart(2, "0")}T00:00:00Z`, createdBy: "Demo Staff A",
});
/** Shown on the Job Vacancies page only while the real list cannot be read (the module's database tables are not applied yet). */
export const DEMO_VACANCIES: StaffVacancy[] = [
  v(1, "Agricultural Extension Officer", "Agricultural Dev. Org.", "Arusha", "2027-01-28", "published"),
  v(2, "Fish Farming Assistant", "Lake Fish Group", "Mwanza", "2026-12-24", "published"),
  v(3, "Livestock Assistant", "Farmers' Group", "Dodoma", "2027-01-20", "published"),
  v(4, "Administration & Finance Officer", "Agricultural Dev. Org.", "Dar es Salaam", "2027-01-19", "published"),
  v(5, "Crop Processing Supervisor", "Agri-Processing Ltd", "Morogoro", "2027-01-18", "draft"),
  v(6, "Seasonal Field Worker", "Farmers' Group", "Dodoma", "2026-11-30", "closed"),
];

type P = {
  demo: string; tabs: { overview: string; all: string; proposals: string; followups: string; documents: string }; add: string; kpi: { total: string; active: string; planning: string; completed: string; onhold: string };
  funding: string; target: string; received: string; funded: string; byStatus: string; projects: string; list: string; search: string; allStatus: string; allRegions: string;
  cols: { name: string; region: string; stage: string; progress: string; funding: string; next: string; actions: string };
  status: Record<ProjectStatus, string>; stages: Record<DemoProject["stage"], string>; view: string; edit: string; more: string; none: string;
  prop: { title: string; applicant: string; submitted: string; stage: string; assignee: string; updated: string; next: string };
  fu: { title: string; project: string; assignee: string; due: string; priority: string; status: string; pending: string; completed: string; overdue: string; low: string; normal: string; high: string; urgent: string };
  doc: { name: string; project: string; type: string; by: string; date: string; types: Record<string, string>; upload: string };
  detail: { crumb: string; edit: string; addUpdate: string; addFollowup: string; tabs: Record<"overview" | "progress" | "activities" | "funding" | "documents" | "history", string>; info: string; ref: string; owner: string; location: string; stage: string; start: string; end: string; status: string; progress: string; fundingSummary: string; collected: string; remaining: string; deadline: string; nextFollowup: string; assigned: string; milestones: string; done: string; open: string; evidence: string; due: string; history: string; image: string; notFound: string; back: string };
  form: { title: string; name: string; region: string; stage: string; owner: string; summary: string; start: string; end: string; target: string; saveDraft: string; publish: string; cancel: string; note: string; titleFu: string; assignee: string; dueDate: string; priority: string; add: string; update: string; updateBody: string };
  previewOnly: string; badge: string;
  dash: { greeting: string; sub: string; members: string; vacancies: string; projects: string; verified: string; projectStatus: string; recent: string; quick: string; createVacancy: string; addProject: string; verifyPayment: string; addFollowup: string; viewAll: string; demoNote: string; fromContrib: string; notAvailable: string };
  jobs: { employers: string; applications: string; employer: string; org: string; contact: string; location: string; count: string; status: string; actions: string; applicant: string; vacancy: string; date: string; view: string; active: string; inactive: string; app: Record<string, string>; demo: string; previewOnly: string; searchEmp: string };
};

const EN: P = {
  demo: "Demonstration data: names, figures and dates on this page are invented to show the design. Nothing here is saved and none of it is a TDSP record.",
  tabs: { overview: "Overview", all: "All Projects", proposals: "Proposals", followups: "Follow-ups", documents: "Documents" }, add: "Add Project",
  kpi: { total: "Total Projects", active: "Active", planning: "Planning", completed: "Completed", onhold: "On Hold" },
  funding: "Funding Overview", target: "Total Target", received: "Verified Received", funded: "funded", byStatus: "Projects by Status", projects: "Projects", list: "Project List", search: "Search projects...", allStatus: "All Status", allRegions: "All Regions",
  cols: { name: "Project Name", region: "Region", stage: "Stage", progress: "Progress", funding: "Funding", next: "Next Follow-up", actions: "Actions" },
  status: { active: "Active", planning: "Planning", completed: "Completed", onhold: "On Hold" },
  stages: { proposal: "Proposal", review: "Review", approved: "Approved", implementation: "Implementation", closed: "Closed" }, view: "View", edit: "Edit", more: "More actions", none: "Nothing matches.",
  prop: { title: "Proposal", applicant: "Applicant", submitted: "Submitted", stage: "Stage", assignee: "Assigned to", updated: "Last updated", next: "Next action" },
  fu: { title: "Follow-up", project: "Project", assignee: "Assigned to", due: "Due", priority: "Priority", status: "Status", pending: "Pending", completed: "Completed", overdue: "Overdue", low: "Low", normal: "Normal", high: "High", urgent: "Urgent" },
  doc: { name: "Document", project: "Project", type: "Type", by: "Uploaded by", date: "Uploaded", types: { proposal: "Proposal", budget: "Budget", report: "Report", agreement: "Agreement", other: "Other" }, upload: "Upload document" },
  detail: { crumb: "Projects & Proposals", edit: "Edit Project", addUpdate: "Add Update", addFollowup: "Add Follow-up", tabs: { overview: "Overview", progress: "Progress & Milestones", activities: "Activities & Follow-ups", funding: "Funding", documents: "Documents", history: "History" }, info: "Project Information", ref: "Project Reference", owner: "Owner", location: "Location", stage: "Stage", start: "Start Date", end: "Expected Completion", status: "Status", progress: "Progress", fundingSummary: "Funding Summary", collected: "Collected", remaining: "Remaining", deadline: "Deadline", nextFollowup: "Next Follow-up", assigned: "Assigned to", milestones: "Milestones", done: "Done", open: "Open", evidence: "Evidence", due: "Due", history: "History", image: "Project image", notFound: "This demonstration project does not exist.", back: "Back to projects" },
  form: { title: "Add project (design preview)", name: "Project name", region: "Region", stage: "Stage", owner: "Owner", summary: "Summary", start: "Start date", end: "Expected completion", target: "Funding target (TSh)", saveDraft: "Save draft", publish: "Publish", cancel: "Cancel", note: "Preview only: this form does not save anything yet.", titleFu: "Follow-up", assignee: "Assigned to", dueDate: "Due date", priority: "Priority", add: "Add follow-up (design preview)", update: "Add update (design preview)", updateBody: "What happened" },
  previewOnly: "Preview only. Nothing was saved.", badge: "Design preview",
  dash: { greeting: "Here is what's happening at TDSP today.", sub: "", members: "Total Members", vacancies: "Job Vacancies", projects: "Projects", verified: "Verified Funding", projectStatus: "Project Status", recent: "Recent Activity", quick: "Quick Actions", createVacancy: "Create Vacancy", addProject: "Add Project", verifyPayment: "Verify Payment", addFollowup: "Add Follow-up", viewAll: "View All", demoNote: "Demonstration data (design preview).", fromContrib: "Verified payments only", notAvailable: "Not available" },
  jobs: { employers: "Employers", applications: "Applications", employer: "Employer", org: "Organisation", contact: "Contact", location: "Location", count: "Vacancies", status: "Status", actions: "Actions", applicant: "Applicant", vacancy: "Vacancy", date: "Applied", view: "View", active: "Active", inactive: "Inactive", app: { new: "New", reviewing: "Reviewing", shortlisted: "Shortlisted", declined: "Declined" }, demo: "Demonstration data: invented to show the design. Applicant tracking is not built.", previewOnly: "Preview only. Nothing was saved.", searchEmp: "Search employers..." },
};
const SW: P = {
  demo: "Data ya maonyesho: majina, namba na tarehe kwenye ukurasa huu ni za kubuni ili kuonyesha muundo. Hakuna kinachohifadhiwa wala si kumbukumbu halisi ya TDSP.",
  tabs: { overview: "Muhtasari", all: "Miradi Yote", proposals: "Mapendekezo", followups: "Ufuatiliaji", documents: "Nyaraka" }, add: "Ongeza Mradi",
  kpi: { total: "Jumla ya Miradi", active: "Inaendelea", planning: "Mipango", completed: "Imekamilika", onhold: "Imesimamishwa" },
  funding: "Muhtasari wa Ufadhili", target: "Lengo la Jumla", received: "Kilichothibitishwa", funded: "imefadhiliwa", byStatus: "Miradi kwa Hali", projects: "Miradi", list: "Orodha ya Miradi", search: "Tafuta miradi...", allStatus: "Hali Zote", allRegions: "Mikoa Yote",
  cols: { name: "Jina la Mradi", region: "Mkoa", stage: "Hatua", progress: "Maendeleo", funding: "Ufadhili", next: "Ufuatiliaji Ujao", actions: "Vitendo" },
  status: { active: "Inaendelea", planning: "Mipango", completed: "Imekamilika", onhold: "Imesimamishwa" },
  stages: { proposal: "Pendekezo", review: "Mapitio", approved: "Imeidhinishwa", implementation: "Utekelezaji", closed: "Imefungwa" }, view: "Tazama", edit: "Hariri", more: "Vitendo zaidi", none: "Hakuna kinacholingana.",
  prop: { title: "Pendekezo", applicant: "Mwombaji", submitted: "Lilipowasilishwa", stage: "Hatua", assignee: "Amepewa", updated: "Lilisasishwa", next: "Hatua ijayo" },
  fu: { title: "Ufuatiliaji", project: "Mradi", assignee: "Amepewa", due: "Tarehe", priority: "Kipaumbele", status: "Hali", pending: "Unasubiri", completed: "Umekamilika", overdue: "Umechelewa", low: "Chini", normal: "Kawaida", high: "Juu", urgent: "Haraka" },
  doc: { name: "Nyaraka", project: "Mradi", type: "Aina", by: "Aliyepakia", date: "Tarehe", types: { proposal: "Pendekezo", budget: "Bajeti", report: "Ripoti", agreement: "Makubaliano", other: "Nyingine" }, upload: "Pakia nyaraka" },
  detail: { crumb: "Miradi na Mapendekezo", edit: "Hariri Mradi", addUpdate: "Ongeza Taarifa", addFollowup: "Ongeza Ufuatiliaji", tabs: { overview: "Muhtasari", progress: "Maendeleo na Hatua Muhimu", activities: "Shughuli na Ufuatiliaji", funding: "Ufadhili", documents: "Nyaraka", history: "Historia" }, info: "Taarifa za Mradi", ref: "Kumbukumbu ya Mradi", owner: "Mmiliki", location: "Mahali", stage: "Hatua", start: "Tarehe ya Kuanza", end: "Kukamilika Kunakotarajiwa", status: "Hali", progress: "Maendeleo", fundingSummary: "Muhtasari wa Ufadhili", collected: "Kilichokusanywa", remaining: "Kilichobaki", deadline: "Mwisho", nextFollowup: "Ufuatiliaji Ujao", assigned: "Amepewa", milestones: "Hatua Muhimu", done: "Imekamilika", open: "Wazi", evidence: "Ushahidi", due: "Tarehe", history: "Historia", image: "Picha ya mradi", notFound: "Mradi huu wa maonyesho haupo.", back: "Rudi kwenye miradi" },
  form: { title: "Ongeza mradi (mfano wa muundo)", name: "Jina la mradi", region: "Mkoa", stage: "Hatua", owner: "Mmiliki", summary: "Muhtasari", start: "Tarehe ya kuanza", end: "Kukamilika kunakotarajiwa", target: "Lengo la ufadhili (TSh)", saveDraft: "Hifadhi rasimu", publish: "Chapisha", cancel: "Ghairi", note: "Mfano tu: fomu hii bado haihifadhi chochote.", titleFu: "Ufuatiliaji", assignee: "Amepewa", dueDate: "Tarehe", priority: "Kipaumbele", add: "Ongeza ufuatiliaji (mfano wa muundo)", update: "Ongeza taarifa (mfano wa muundo)", updateBody: "Kilichotokea" },
  previewOnly: "Mfano tu. Hakuna kilichohifadhiwa.", badge: "Mfano wa muundo",
  dash: { greeting: "Haya ndiyo yanayoendelea TDSP leo.", sub: "", members: "Jumla ya Wanachama", vacancies: "Nafasi za Kazi", projects: "Miradi", verified: "Ufadhili Uliothibitishwa", projectStatus: "Hali ya Miradi", recent: "Shughuli za Hivi Karibuni", quick: "Vitendo vya Haraka", createVacancy: "Unda Nafasi", addProject: "Ongeza Mradi", verifyPayment: "Thibitisha Malipo", addFollowup: "Ongeza Ufuatiliaji", viewAll: "Tazama Yote", demoNote: "Data ya maonyesho (mfano wa muundo).", fromContrib: "Malipo yaliyothibitishwa tu", notAvailable: "Haipatikani" },
  jobs: { employers: "Waajiri", applications: "Maombi", employer: "Mwajiri", org: "Shirika", contact: "Mawasiliano", location: "Mahali", count: "Nafasi", status: "Hali", actions: "Vitendo", applicant: "Mwombaji", vacancy: "Nafasi", date: "Aliomba", view: "Tazama", active: "Anatumika", inactive: "Hatumiki", app: { new: "Mpya", reviewing: "Inapitiwa", shortlisted: "Ameteuliwa", declined: "Amekataliwa" }, demo: "Data ya maonyesho: ya kubuni ili kuonyesha muundo. Ufuatiliaji wa waombaji haujajengwa.", previewOnly: "Mfano tu. Hakuna kilichohifadhiwa.", searchEmp: "Tafuta waajiri..." },
};
export const previewText = (lang: Locale): P => (lang === "sw" ? SW : EN);
export const tzs = (n: number) => `TSh ${n.toLocaleString("en-US")}`;
export const fmtDate = (lang: Locale, iso: string) => (iso ? new Intl.DateTimeFormat(lang === "sw" ? "sw-TZ" : "en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`)) : "-");
