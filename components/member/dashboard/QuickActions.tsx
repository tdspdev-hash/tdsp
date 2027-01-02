import Link from "next/link";
import { ArrowRight, FolderOpen, GraduationCap, Lock, ShoppingCart, Sprout } from "lucide-react";
import { MEMBER_SECTIONS } from "@/components/member/sections";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import styles from "./Dashboard.module.css";

/** Only member pages that exist. Pages still being built say so themselves when opened. */
const ACTIONS = [
  { key: "requests", slug: "service-requests", Icon: Sprout },
  { key: "training", slug: "training", Icon: GraduationCap },
  { key: "markets", slug: "markets", Icon: ShoppingCart },
  { key: "documents", slug: "documents", Icon: FolderOpen },
] as const;

export function QuickActions({ base, dict, locked = [], lockedLabel }: { base: string; dict: Dictionary["portal"]["dash"]; /** Section slugs this member has no entitlement for: same padlock as the menu, the page itself explains. */ locked?: readonly string[]; lockedLabel: string }) {
  return (
    <ul className={styles.actions}>
      {ACTIONS.map(({ key, slug, Icon }) => {
        const ready = MEMBER_SECTIONS.find((s) => s.slug === slug)?.ready ?? false;
        return (
        <li key={key}>
          <Link href={`${base}/${slug}`}>
            <span className={styles.icon} aria-hidden="true"><Icon size={20} /></span>
            <span className={styles.actionText}>
              <strong>{dict.actions[key].title}</strong>
              <small>{dict.actions[key].text}</small>
              {!ready && <span className={styles.preparing}>{dict.preparing}</span>}
            </span>
            {locked.includes(slug)
              ? <Lock size={16} role="img" aria-label={lockedLabel} className={styles.arrow} />
              : <ArrowRight size={18} aria-hidden="true" className={styles.arrow} />}
          </Link>
        </li>
        );
      })}
    </ul>
  );
}
