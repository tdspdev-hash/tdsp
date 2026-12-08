import { Briefcase, Coins, FileText, FolderKanban, GraduationCap, HandHelping, House, IdCard, Info, KeyRound, LayoutGrid, LogIn, Newspaper, Phone, Sparkles, Store, UserPlus, UserRound, Wheat, type LucideIcon } from "lucide-react";
import type { PageKey } from "@/lib/navigation";

/** One icon per public section, shared by the desktop mega menu and the mobile More page. */
export const PAGE_ICONS: Record<PageKey, LucideIcon> = {
  home: House, about: Info, membership: IdCard, valueChain: Wheat, projects: FolderKanban, financial: Coins, markets: Store, training: GraduationCap,
  providers: HandHelping, jobs: Briefcase, documents: FileText, contact: Phone, news: Newspaper, newsOnly: Newspaper, fursa: Sparkles, account: UserRound, login: LogIn, join: UserPlus,
};
export const SERVICES_ICON = LayoutGrid;
export const PASSWORD_ICON = KeyRound;
