import { Beef, ChartColumn, Factory, Fish, GraduationCap, HeartHandshake, Laptop, Settings, Sprout, Users, type LucideIcon } from "lucide-react";
import type { JobCategory } from "@/lib/jobs/config";

export const CATEGORY_ICONS: Record<JobCategory, LucideIcon> = {
  agribusiness: Sprout, livestock: Beef, fisheries: Fish, processing: Factory, sales: ChartColumn,
  admin: Users, ict: Laptop, engineering: Settings, education: GraduationCap, community: HeartHandshake,
};
