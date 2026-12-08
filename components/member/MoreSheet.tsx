"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { X, type LucideIcon } from "lucide-react";
import styles from "./MoreSheet.module.css";

type Item = { key: string; href: string; label: string; Icon: LucideIcon };

/** Bottom sheet on a native <dialog>: focus is trapped, Escape closes it, and the page behind is inert while it is open. */
export function MoreSheet({ id, open, onClose, items, title, closeLabel, children }: { id: string; open: boolean; onClose: () => void; items?: Item[]; title: string; closeLabel: string; /** Replaces the flat list (public menu). */ children?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  // Close after navigating.
  useEffect(() => onClose(), [pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <dialog
      ref={ref}
      id={id}
      className={styles.sheet}
      aria-labelledby={`${id}-title`}
      onCancel={(e) => { e.preventDefault(); onClose(); }} // Escape: let state close it, so a late native 'close' event cannot shut a reopened sheet
      onClick={(e) => { if (e.target === ref.current) onClose(); }}
    >
      <div className={styles.panel}>
        <span className={styles.grip} aria-hidden="true" />
        <div className={styles.head}>
          <h2 id={`${id}-title`}>{title}</h2>
          <button type="button" className={styles.close} onClick={onClose} aria-label={closeLabel}><X size={22} aria-hidden="true" /></button>
        </div>
        {children ?? <ul className={styles.list}>
          {items?.map(({ key, href, label, Icon }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <li key={key}>
                <Link href={href} aria-current={active ? "page" : undefined} className={active ? styles.active : undefined} onClick={onClose}>
                  <Icon size={22} aria-hidden="true" />
                  <span>{label}</span>
                </Link>
              </li>
            );
          })}
        </ul>}
      </div>
    </dialog>
  );
}
