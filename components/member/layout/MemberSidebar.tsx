"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown, Lock, LogOut, UserPlus, X } from "lucide-react";
import { STAFF_SECTIONS } from "@/lib/staff/config";
import { signOutMember } from "@/lib/auth/client";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { JOBS_CHILDREN, MEMBER_SECTIONS, memberPath } from "../sections";
import { Avatar } from "../Avatar";
import styles from "./MemberSidebar.module.css";

export const DRAWER_EVENT = "tdsp:member-drawer";
const under = (p: string, href: string) => p === href || p.startsWith(`${href}/`);
const ICONS = [...STAFF_SECTIONS, ...MEMBER_SECTIONS, { key: "register", Icon: UserPlus }];

type Props = { lang: Locale; dict: Dictionary["portal"]; name: string; category: string | null; unread: number; locked?: readonly string[]; logoutLabel: string; avatarUrl?: string | null; children?: ReactNode; /** Replaces the member sections (the staff area passes its own list). */ items?: readonly { key: string; href: string; label: string; /** Collapsible group key and its heading (staff area). Items without a group are shown on their own. */ group?: string; groupLabel?: string }[]; /** Heading above Sign out (staff area). */ accountLabel?: string; /** The line under the name, when it is not a member's own category. */ roleText?: string; /** When given, desktop users can shrink the sidebar to icons (staff area). */ collapseLabel?: string; /** When given, the profile card at the top is a link here (where the person changes their photo). */ profileHref?: string };

/**
 * THE member navigation: dark-green sidebar on desktop (>= 900px), the same markup as a drawer below that. One
 * component for every member page (rendered by app/[lang]/member/layout.tsx). Active items come from the route.
 */
export function MemberSidebar({ lang, dict, name, category, unread, locked = [], logoutLabel, avatarUrl, children, items, collapseLabel, roleText, profileHref, accountLabel }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const jobsBase = memberPath(lang, "jobs");
  const inJobs = under(pathname, jobsBase);
  const [jobsOpen, setJobsOpen] = useState<boolean | null>(null); // null = follow the route
  const expanded = jobsOpen ?? inJobs;
  const [drawer, setDrawer] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  // Collapsible groups (staff area): which are closed is kept while you move between pages (the layout, and this state, stay mounted); the group of the page you open always opens.
  const [closed, setClosed] = useState<string[]>([]);
  const toggleGroup = (key: string) => setClosed((c) => (c.includes(key) ? c.filter((x) => x !== key) : [...c, key]));
  const [lastPath, setLastPath] = useState(pathname);
  const closeRef = useRef<HTMLButtonElement>(null);
  if (lastPath !== pathname) { setLastPath(pathname); setDrawer(false); setJobsOpen(null); setClosed((c) => c.filter((g) => !items?.some((x) => x.group === g && under(pathname, x.href)))); } // navigating closes the drawer

  useEffect(() => {
    const open = () => setDrawer(true);
    window.addEventListener(DRAWER_EVENT, open);
    return () => window.removeEventListener(DRAWER_EVENT, open);
  }, []);
  useEffect(() => {
    document.body.dataset.memberDrawer = drawer ? "open" : "";
    if (drawer) closeRef.current?.focus();
    return () => { document.body.dataset.memberDrawer = ""; };
  }, [drawer]);

  const childActive = (key: string) => {
    const saved = under(pathname, `${jobsBase}/saved`), apps = under(pathname, `${jobsBase}/applications`);
    return key === "saved" ? saved : key === "applications" ? apps : inJobs && !saved && !apps;
  };
  const s = dict.sidebar;
  const badge = unread > 99 ? "99+" : String(unread);
  const sub = { search: dict.jobsMenu.search, saved: dict.jobsMenu.saved, applications: dict.jobsMenu.applications } as const;

  return (
    <>
      <div className={styles.overlay} data-open={drawer} onClick={() => setDrawer(false)} aria-hidden="true" />
      <aside id="member-sidebar" className={styles.sidebar} data-open={drawer} data-collapsed={collapsed} data-grouped={items?.some((x) => x.group) ? "true" : undefined} onKeyDown={(e) => { if (e.key === "Escape") setDrawer(false); }}>
        <button ref={closeRef} type="button" className={styles.close} aria-label={s.close} onClick={() => setDrawer(false)}><X size={22} aria-hidden="true" /></button>
        {collapseLabel && (
          <button type="button" className={styles.collapse} aria-label={collapseLabel} aria-pressed={collapsed} onClick={() => setCollapsed((v) => !v)}>
            <ChevronDown size={20} aria-hidden="true" />
          </button>
        )}
        {(() => {
          const card = (
            <>
              <Avatar name={name} src={avatarUrl} className={styles.avatar} />
              <div className={styles.who}>
                <strong title={name}>{name}</strong>
                {roleText ? <small>{roleText}</small> : category && <small>{s.profileLabel} · {category}</small>}
              </div>
            </>
          );
          return profileHref
            ? <Link href={profileHref} className={`${styles.profile} ${styles.profileLink}`} aria-current={pathname === profileHref ? "page" : undefined}>{card}</Link>
            : <div className={styles.profile}>{card}</div>;
        })()}
        <div className={styles.scroll}>
        <nav aria-label={dict.navLabel} className={styles.nav}>
          <ul>
            {items ? (() => {
              const link = ({ key, href, label }: { key: string; href: string; label: string }) => {
                const Icon = ICONS.find((x) => x.key === key)!.Icon; // icons are resolved here: components cannot cross from the server layout
                const active = under(pathname, href);
                return <li key={key}><Link href={href} title={label} className={active ? styles.active : undefined} aria-current={active && pathname === href ? "page" : undefined}><Icon size={22} aria-hidden="true" /><span>{label}</span></Link></li>;
              };
              const out: ReactNode[] = [];
              for (let n = 0; n < items.length; n++) {
                const it = items[n];
                if (!it.group) { out.push(link(it)); continue; }
                const run = [it];
                while (items[n + 1]?.group === it.group) run.push(items[++n]);
                const open = !closed.includes(it.group);
                out.push(
                  <li key={`g-${it.group}`} className={styles.group} data-open={open}>
                    <button type="button" className={styles.groupBtn} aria-expanded={open} aria-controls={`sd-nav-${it.group}`} onClick={() => toggleGroup(it.group!)}>
                      <span>{it.groupLabel}</span><ChevronDown size={16} aria-hidden="true" />
                    </button>
                    <div className={styles.groupBody} id={`sd-nav-${it.group}`}><ul>{run.map(link)}</ul></div>
                  </li>,
                );
              }
              return out;
            })() : MEMBER_SECTIONS.filter((s) => s.key !== "profile").map(({ key, slug, Icon }) => { // My Profile lives in the header account menu
              const href = memberPath(lang, slug);
              if (key === "jobs") {
                return (
                  <li key={key}>
                    <div className={`${styles.parent} ${inJobs ? styles.parentActive : ""}`}>
                      <Link href={href} ><Icon size={22} aria-hidden="true" /><span>{dict.jobsMenu.parent}</span></Link>
                      <button type="button" aria-expanded={expanded} aria-controls="member-jobs-sub" aria-label={s.collapse} onClick={() => setJobsOpen(!expanded)}><ChevronDown size={18} aria-hidden="true" className={expanded ? styles.flip : undefined} /></button>
                    </div>
                    {expanded && (
                      <ul id="member-jobs-sub" className={styles.sub}>
                        {JOBS_CHILDREN.map((c) => (
                          <li key={c.key}><Link href={memberPath(lang, c.slug)} className={childActive(c.key) ? styles.subActive : undefined} aria-current={childActive(c.key) && (pathname === memberPath(lang, c.slug)) ? "page" : undefined}><c.Icon size={18} aria-hidden="true" /><span>{sub[c.key]}</span></Link></li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              }
              const active = under(pathname, href);
              return (
                <li key={key}>
                  <Link href={href} className={active ? styles.active : undefined} aria-current={active && pathname === href ? "page" : undefined}>
                    <Icon size={22} aria-hidden="true" /><span>{dict.nav[key]}</span>
                    {locked.includes(key) && <Lock size={15} aria-label={s.locked} role="img" data-locked="true" className={styles.lock} />}
                    {key === "notifications" && unread > 0 && <span className={styles.badge} aria-label={String(unread)}>{badge}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        {children}
        </div>
        <div className={styles.foot}>
          {accountLabel && <p className={styles.accountLabel}>{accountLabel}</p>}
          <button type="button" className={styles.logout} onClick={async () => { await signOutMember(); router.refresh(); }}><LogOut size={22} aria-hidden="true" />{logoutLabel}</button>
        </div>
        {collapseLabel && <div className={styles.art} aria-hidden="true" />}
      </aside>
    </>
  );
}
