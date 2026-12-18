"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import styles from "./Staff.module.css";

/** A larger native dialog for forms: title, close button, scrolling body. Focus is trapped and Escape closes it. Children are mounted only while it is open, so a form starts fresh each time. */
export function AdminModal({ open, title, closeLabel, onClose, children }: { open: boolean; title: string; closeLabel: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className={styles.modal} aria-labelledby="modal-title" onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      {open && (
        <>
          <header className={styles.modalHead}>
            <h2 id="modal-title">{title}</h2>
            <button type="button" className={styles.modalClose} aria-label={closeLabel} onClick={onClose}><X size={20} aria-hidden="true" /></button>
          </header>
          <div className={styles.modalBody}>{children}</div>
        </>
      )}
    </dialog>
  );
}
