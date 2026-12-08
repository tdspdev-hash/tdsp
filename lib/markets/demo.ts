import "server-only";
import { demoDataOn } from "@/lib/demo-data/gate";
import type { Locale } from "@/lib/i18n/config";
import type { Listing, ListingStatus, MarketCategory } from "./config";

/**
 * DEMONSTRATION marketplace listings for the Masoko layout. Invented, never stored, never real TDSP listings, no seller names.
 * Needs an explicit opt-in (TDSP_DEMO_MARKETS=1) and is refused whenever VERCEL_ENV is "production".
 */
export const demoMarketsEnabled = () => demoDataOn("MARKETS");

type Seed = { c: MarketCategory; sw: [string, string]; en: [string, string]; area: string; region: string; price: number | null; unit?: string; plus?: boolean; image?: string };
const S: Seed[] = [
  { c: "kilimo", sw: ["Nyanya Bora (Kg)", "Nyanya freshi kutoka shambani bila kemikali."], en: ["Quality Tomatoes (Kg)", "Fresh tomatoes straight from the farm, no chemicals."], area: "Mbagala", region: "Dar es Salaam", price: 2000, unit: "Kg", image: "tomatoes" },
  { c: "ufundi", sw: ["Vikapu vya Kisasa", "Vikapu vya mikono vilivyotengenezwa kwa ubora na ubunifu."], en: ["Modern Baskets", "Handwoven baskets made with quality and creativity."], area: "Temeke", region: "Dar es Salaam", price: 15000, image: "baskets" },
  { c: "teknolojia", sw: ["Huduma za Kompyuta", "Ukarabati, matengenezo na ushauri wa mifumo ya kompyuta."], en: ["Computer Services", "Repairs, maintenance and advice on computer systems."], area: "Ilala", region: "Dar es Salaam", price: 10000, plus: true, image: "laptop" },
  { c: "biashara", sw: ["Asali Asilia (500g)", "Asali safi na halisi kutoka kwa wafugaji wa nyuki."], en: ["Natural Honey (500g)", "Pure, genuine honey from beekeepers."], area: "Kibaha", region: "Pwani", price: 12000, image: "honey" },
  { c: "kilimo", sw: ["Mahindi Safi", "Mahindi makavu yaliyochambuliwa."], en: ["Clean Maize", "Dried, sorted maize."], area: "Kibaha", region: "Pwani", price: 900, unit: "Kg" },
  { c: "kilimo", sw: ["Maharage ya Njano", "Maharage yaliyokaushwa vizuri."], en: ["Yellow Beans", "Well-dried beans."], area: "Morogoro Mjini", region: "Morogoro", price: 2800, unit: "Kg" },
  { c: "kilimo", sw: ["Mchele wa Kyela", "Mchele wenye harufu nzuri."], en: ["Kyela Rice", "Fragrant rice."], area: "Kyela", region: "Mbeya", price: 3200, unit: "Kg" },
  { c: "kilimo", sw: ["Vitunguu Maji", "Vitunguu vipya vya msimu."], en: ["Red Onions", "Fresh seasonal onions."], area: "Kilosa", region: "Morogoro", price: null },
  { c: "kilimo", sw: ["Parachichi Hass", "Parachichi bora kwa soko."], en: ["Hass Avocados", "Market-grade avocados."], area: "Njombe Mjini", region: "Njombe", price: 1500, unit: "Kg" },
  { c: "kilimo", sw: ["Ndizi Mbivu", "Ndizi za kupika na kula."], en: ["Ripe Bananas", "Cooking and eating bananas."], area: "Rungwe", region: "Mbeya", price: 500, unit: "Kg" },
  { c: "kilimo", sw: ["Alizeti", "Mbegu za alizeti zilizokaushwa."], en: ["Sunflower Seed", "Dried sunflower seed."], area: "Singida Mjini", region: "Singida", price: 1100, unit: "Kg" },
  { c: "ufundi", sw: ["Mikeka ya Mkonge", "Mikeka imara ya mkonge."], en: ["Sisal Mats", "Strong sisal mats."], area: "Tanga Mjini", region: "Tanga", price: 8000 },
  { c: "ufundi", sw: ["Vinyago vya Mbao", "Vinyago vilivyochongwa kwa mkono."], en: ["Wooden Carvings", "Hand-carved figures."], area: "Mtwara Mjini", region: "Mtwara", price: null },
  { c: "ufundi", sw: ["Shanga za Mapambo", "Mikufu na bangili za shanga."], en: ["Beaded Jewellery", "Beaded necklaces and bracelets."], area: "Arusha Mjini", region: "Arusha", price: 5000 },
  { c: "ufundi", sw: ["Vitambaa vya Kitenge", "Vitenge vya rangi mbalimbali."], en: ["Kitenge Fabrics", "Kitenge in many colours."], area: "Ilala", region: "Dar es Salaam", price: 20000, plus: true },
  { c: "teknolojia", sw: ["Usanifu wa Tovuti", "Tovuti rahisi kwa biashara ndogo."], en: ["Website Design", "Simple websites for small businesses."], area: "Kinondoni", region: "Dar es Salaam", price: null },
  { c: "teknolojia", sw: ["Ukarabati wa Simu", "Ukarabati wa simu za mkononi."], en: ["Phone Repair", "Mobile phone repairs."], area: "Dodoma Mjini", region: "Dodoma", price: 5000, plus: true },
  { c: "biashara", sw: ["Unga wa Dona", "Unga wa dona uliosagwa upya."], en: ["Whole-grain Maize Flour", "Freshly milled flour."], area: "Iringa Mjini", region: "Iringa", price: 1800, unit: "Kg" },
  { c: "biashara", sw: ["Mafuta ya Alizeti", "Mafuta safi ya kupikia."], en: ["Sunflower Oil", "Pure cooking oil."], area: "Singida Mjini", region: "Singida", price: 6500, unit: "Lita" },
  { c: "biashara", sw: ["Sabuni za Asili", "Sabuni zilizotengenezwa kwa mikono."], en: ["Natural Soaps", "Handmade soaps."], area: "Morogoro Mjini", region: "Morogoro", price: 3000 },
  { c: "huduma", sw: ["Ushauri wa Kilimo", "Ushauri wa mbinu bora za kilimo."], en: ["Farming Advice", "Advice on good farming practice."], area: "Morogoro Mjini", region: "Morogoro", price: null },
  { c: "huduma", sw: ["Usafirishaji wa Mazao", "Usafiri wa mazao hadi sokoni."], en: ["Produce Transport", "Transport of produce to market."], area: "Kibaha", region: "Pwani", price: null },
  { c: "huduma", sw: ["Mafunzo ya Ufugaji", "Mafunzo mafupi ya ufugaji."], en: ["Livestock Training", "Short livestock courses."], area: "Dodoma Mjini", region: "Dodoma", price: 25000 },
  { c: "huduma", sw: ["Ukaguzi wa Ubora", "Ukaguzi wa ubora wa mazao."], en: ["Quality Inspection", "Produce quality checks."], area: "Ilala", region: "Dar es Salaam", price: null },
];
// 18 active, 4 need review, 2 expired (the mockup's overview figures, now computed from these rows).
const STATUS: ListingStatus[] = S.map((_, i) => (i < 4 || ![4, 9, 14, 19, 5, 22].includes(i) ? "active" : [4, 9, 14, 19].includes(i) ? "review" : "expired"));

export const demoListings = (lang: Locale): Listing[] =>
  S.map((s, i) => {
    const [title, description] = lang === "sw" ? s.sw : s.en;
    return {
      id: `demo-${String(i + 1).padStart(2, "0")}`,
      category: s.c, title, description, area: s.area, region: s.region, price: s.price, unit: s.unit ?? null, plus: s.plus ?? false,
      status: STATUS[i], image: s.image ? `/demo/markets/${s.image}.jpg` : null,
      createdAt: new Date(Date.UTC(2026, 11, 2) - i * 86_400_000).toISOString(),
    };
  });
