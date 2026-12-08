import "server-only";
import { demoDataOn } from "@/lib/demo-data/gate";
import type { Locale } from "@/lib/i18n/config";
import type { Training, TargetGroup, TrainingStatus } from "./config";

/**
 * DEMONSTRATION training records for the Mafunzo layout. Invented: not TDSP programmes, no dates TDSP has set, no trainers,
 * fees, certificates or attendance figures. Needs the explicit opt-in TDSP_DEMO_TRAINING=1 and is refused whenever
 * VERCEL_ENV is "production".
 */
export const demoTrainingEnabled = () => demoDataOn("TRAINING");

type Seed = { sw: [string, string]; en: [string, string]; s: string; e: string; area: string; region: string; g: TargetGroup; st: TrainingStatus; img?: string };
const S: Seed[] = [
  { sw: ["Kilimo Hai na Usimamizi wa Udongo", "Mbinu bora za kilimo hai, utunzaji wa udongo na kuongeza mavuno."], en: ["Organic Farming and Soil Management", "Good organic farming methods, soil care and higher yields."], s: "2026-11-20", e: "2026-12-05", area: "Temeke", region: "Dar es Salaam", g: "farmers", st: "ongoing", img: "seedlings" },
  { sw: ["Ufugaji Bora wa Mifugo", "Mbinu za kisasa za ufugaji, lishe, kinga za magonjwa na biashara."], en: ["Better Livestock Keeping", "Modern livestock methods, feed, disease prevention and business."], s: "2026-12-10", e: "2026-12-12", area: "Kibaha", region: "Pwani", g: "livestock", st: "upcoming", img: "goats" },
  { sw: ["Uongezaji Thamani wa Mazao", "Usindikaji na uongezaji thamani wa mazao ya kilimo (asali, matunda, n.k.)."], en: ["Adding Value to Produce", "Processing and adding value to farm produce (honey, fruit, etc.)."], s: "2026-11-15", e: "2026-11-17", area: "Mbeya Mjini", region: "Mbeya", g: "entrepreneurs", st: "completed", img: "honey" },
  { sw: ["Teknolojia za Kidijitali Katika Kilimo", "Matumizi ya teknolojia za kidijitali katika uzalishaji, masoko na fedha."], en: ["Digital Technology in Farming", "Using digital technology in production, markets and finance."], s: "2026-12-18", e: "2026-12-20", area: "Arusha Mjini", region: "Arusha", g: "entrepreneurs", st: "upcoming", img: "laptop" },
  { sw: ["Uhifadhi wa Mazao Baada ya Mavuno", "Kupunguza upotevu wa mazao kwa uhifadhi bora."], en: ["Post-harvest Storage", "Reducing produce losses through better storage."], s: "2026-11-28", e: "2026-12-08", area: "Morogoro Mjini", region: "Morogoro", g: "farmers", st: "ongoing" },
  { sw: ["Usimamizi wa Fedha kwa Wakulima", "Kupanga bajeti na kutunza kumbukumbu za shamba."], en: ["Money Management for Farmers", "Budgeting and keeping farm records."], s: "2026-12-01", e: "2026-12-10", area: "Dodoma Mjini", region: "Dodoma", g: "farmers", st: "ongoing" },
  { sw: ["Ujasiriamali wa Vijana Vijijini", "Kuanzisha na kuendesha biashara ndogo vijijini."], en: ["Rural Youth Entrepreneurship", "Starting and running a small rural business."], s: "2026-12-22", e: "2026-12-24", area: "Iringa Mjini", region: "Iringa", g: "youth", st: "upcoming" },
  { sw: ["Kilimo cha Mboga Mboga", "Mbinu za kilimo cha mboga mboga kwa soko."], en: ["Vegetable Growing", "Vegetable growing methods for the market."], s: "2026-12-28", e: "2026-12-30", area: "Tanga Mjini", region: "Tanga", g: "women", st: "upcoming" },
  { sw: ["Ufugaji wa Nyuki", "Misingi ya ufugaji wa nyuki na uvunaji wa asali."], en: ["Beekeeping", "Basics of beekeeping and honey harvesting."], s: "2026-11-05", e: "2026-11-06", area: "Tabora Mjini", region: "Tabora", g: "livestock", st: "completed" },
  { sw: ["Kilimo cha Mpunga", "Mbinu bora za kilimo cha mpunga."], en: ["Rice Farming", "Good rice farming methods."], s: "2026-10-28", e: "2026-10-30", area: "Kilosa", region: "Morogoro", g: "farmers", st: "completed" },
  { sw: ["Masoko ya Mazao", "Kuelewa soko na ubora wa bidhaa."], en: ["Produce Marketing", "Understanding the market and product quality."], s: "2026-10-20", e: "2026-10-21", area: "Dodoma Mjini", region: "Dodoma", g: "entrepreneurs", st: "completed" },
  { sw: ["Uandishi wa Andiko la Mradi", "Misingi ya kuandika andiko la mradi."], en: ["Writing a Project Proposal", "Basics of writing a project proposal."], s: "2026-10-10", e: "2026-10-12", area: "Ilala", region: "Dar es Salaam", g: "women", st: "completed" },
];

export const demoTraining = (lang: Locale): Training[] =>
  S.map((x, i) => {
    const [title, description] = lang === "sw" ? x.sw : x.en;
    return { id: `demo-${String(i + 1).padStart(2, "0")}`, title, description, startsOn: x.s, endsOn: x.e, area: x.area, region: x.region, group: x.g, status: x.st, image: x.img ? `/demo/training/${x.img}.jpg` : null };
  });
