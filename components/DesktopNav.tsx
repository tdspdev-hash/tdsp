"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { desktopMenu } from "@/lib/navigation";
import { PAGE_ICONS } from "./navIcons";
import styles from "./DesktopNav.module.css";

/** Desktop header navigation built from the public navigation config: plain links, a dropdown and the Huduma Zetu mega menu. Click or Enter/Space opens, Escape or an outside click closes. */
export function DesktopNav({ lang, nav, linkClass, activeClass }: { lang: Locale; nav: Dictionary["nav"]; linkClass: string; activeClass: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState<string | null>(null);
  const [seen, setSeen] = useState(pathname);
  const root = useRef<HTMLDivElement>(null);
  if (seen !== pathname) { setSeen(pathname); setOpen(null); } // close after navigating
  const nodes = desktopMenu(lang, nav);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(null); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(null); (root.current?.querySelector(`[data-menu="${open}"]`) as HTMLElement | null)?.focus(); } };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [open]);

  return (
    <div ref={root} className={styles.row}>
      {nodes.map((n) => {
        const active = n.isActive(pathname);
        if (n.type === "link") {
          return <Link key={n.key} href={n.href} aria-current={active ? "page" : undefined} className={`${linkClass} ${active ? activeClass : ""}`}>{n.label}</Link>;
        }
        const isOpen = open === n.key;
        return (
          <div key={n.key} className={styles.item}>
            <button type="button" data-menu={n.key} className={`${linkClass} ${styles.trigger} ${active ? activeClass : ""}`} aria-current={active ? "page" : undefined} aria-expanded={isOpen} aria-controls={`menu-${n.key}`} onClick={() => setOpen(isOpen ? null : n.key)}>
              {n.label}<ChevronDown size={16} aria-hidden="true" className={isOpen ? styles.flip : undefined} />
            </button>
            {isOpen && (
              <div id={`menu-${n.key}`} className={`${styles.panel} ${n.mega ? styles.mega : ""}`}>
                <div className={styles.groups}>
                  {n.groups.map((g, gi) => (
                    <section key={gi} aria-label={g.title}>
                      {g.title && <h2>{g.title}</h2>}
                      <ul>
                        {g.items.map((it) => {
                          const Icon = PAGE_ICONS[it.key];
                          const here = pathname === it.href.split("#")[0] || pathname.startsWith(`${it.href.split("#")[0]}/`);
                          return (
                            <li key={it.key}>
                              <Link href={it.href} aria-current={here ? "page" : undefined}>
                                <span className={styles.icon}><Icon size={20} aria-hidden="true" /></span>
                                <span><strong>{it.label}</strong><small>{it.desc}</small></span>
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    </section>
                  ))}
                </div>
                {n.footer && <Link href={n.footer.href} className={styles.footer}>{n.footer.label} →</Link>}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
