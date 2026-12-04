import Link from "next/link";
import { ArrowRight, FolderOpen, GraduationCap, ShoppingCart, Sprout } from "lucide-react";
import { MEMBER_SECTIONS, memberPath } from "@/components/member/sections";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import styles from "./Dashboard.module.css";

/** Only member pages that exist. Pages still being built say so themselves when opened. */
const ACTIONS = [
  { key: "requests", slug: "service-requests", Icon: Sprout },
  { key: "training", slug: "training", Icon: GraduationCap },
  { key: "markets", slug: "markets", Icon: ShoppingCart },
  { key: "documents", slug: "documents", Icon: FolderOpen },
] as const;

export function QuickActions({ lang, dict }: { lang: Locale; dict: Dictionary["portal"]["dash"] }) {
  return (
    <ul className={styles.actions}>
      {ACTIONS.map(({ key, slug, Icon }) => {
        const ready = MEMBER_SECTIONS.find((s) => s.slug === slug)?.ready ?? false;
        return (
        <li key={key}>
          <Link href={memberPath(lang, slug)}>
            <span className={styles.icon} aria-hidden="true"><Icon size={20} /></span>
            <span className={styles.actionText}>
              <strong>{dict.actions[key].title}</strong>
              <small>{dict.actions[key].text}</small>
              {!ready && <span className={styles.preparing}>{dict.preparing}</span>}
            </span>
            <ArrowRight size={18} aria-hidden="true" className={styles.arrow} />
          </Link>
        </li>
        );
      })}
    </ul>
  );
}
