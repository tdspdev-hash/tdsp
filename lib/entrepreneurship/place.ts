import type { Business } from "@/lib/entrepreneurship/config";
import type { ReferenceData } from "@/lib/data/businesses";

/** Place line for a business: village/ward, district, region (names from the approved reference lists), never invented. Empty when nothing is recorded. */
export function placeOf(b: Pick<Business, "village_ward" | "district_id" | "region_id">, ref: ReferenceData): string {
  const district = ref.districts.find((d) => d.id === b.district_id)?.name;
  const region = ref.regions.find((r) => r.id === b.region_id)?.name;
  return [b.village_ward, district, region].filter(Boolean).join(", ");
}
