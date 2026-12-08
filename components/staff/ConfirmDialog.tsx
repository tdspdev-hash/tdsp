"use client";

import { useEffect, useRef } from "react";
import styles from "./Staff.module.css";

/** A native dialog: focus is trapped and Escape cancels. Used before publishing or changing someone's access. */
export function AdminConfirmDialog({ open, title, text, yes, no, onYes, onNo }: { open: boolean; title: string; text?: string; yes: string; no: string; onYes: () => void; onNo: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className={styles.dialog} aria-labelledby="confirm-title" onCancel={(e) => { e.preventDefault(); onNo(); }}>
      <h2 id="confirm-title">{title}</h2>
      {text && <p>{text}</p>}
      <div className={styles.dialogActions}>
        <button type="button" className={styles.btn} onClick={onNo}>{no}</button>
        <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={onYes}>{yes}</button>
      </div>
    </dialog>
  );
}
