"use client";

import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";
import styles from "./Membership.module.css";

/** A native centred dialog (wide for the application review). Full screen below 900px. Focus is trapped and Escape closes it. Children mount only while open, so forms start fresh. */
export function Sheet({ open, wide, title, subtitle, closeLabel, onClose, children }: { open: boolean; wide?: boolean; title: string; subtitle?: string; closeLabel: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className={wide ? `${styles.dlg} ${styles.wide}` : styles.dlg} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      {open && (
        <>
          <header className={styles.dhead}>
            <div><h2 id={id}>{title}</h2>{subtitle && <small>{subtitle}</small>}</div>
            <button type="button" className={styles.x} aria-label={closeLabel} onClick={onClose}><X size={22} aria-hidden="true" /></button>
          </header>
          <div className={styles.dbody}>{children}</div>
        </>
      )}
    </dialog>
  );
}
