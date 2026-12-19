"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import styles from "./Membership.module.css";

type Option = { value: string; label: string };

/** A styled single-choice list (button + listbox) so the open menu matches the form. Keyboard: arrows, Home/End, Enter/Space, Escape. */
export function ListSelect({ label, value, options, placeholder, onChange }: { label: string; value: string; options: Option[]; placeholder: string; onChange: (v: string) => void }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const selected = options.find((o) => o.value === value);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  function show() { setActive(Math.max(0, options.findIndex((o) => o.value === value))); setOpen(true); }
  function pick(i: number) { onChange(options[i].value); setOpen(false); }
  function key(e: React.KeyboardEvent) {
    if (!open) { if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) { e.preventDefault(); show(); } return; }
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); setOpen(false); }
    else if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(options.length - 1, a + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
    else if (e.key === "Home") { e.preventDefault(); setActive(0); }
    else if (e.key === "End") { e.preventDefault(); setActive(options.length - 1); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(active); }
    else if (e.key === "Tab") setOpen(false);
  }

  return (
    <div className={styles.field} ref={root}>
      <span id={`${id}-l`}>{label}</span>
      <div className={styles.lsWrap}>
        <button type="button" className={styles.lsBtn} role="combobox" aria-haspopup="listbox" aria-expanded={open} aria-controls={`${id}-m`} aria-labelledby={`${id}-l ${id}-b`} data-empty={!selected} onClick={() => (open ? setOpen(false) : show())} onKeyDown={key}>
          <span id={`${id}-b`}>{selected ? selected.label : placeholder}</span>
          <ChevronDown size={18} aria-hidden="true" data-open={open} />
        </button>
        {open && (
          <ul id={`${id}-m`} role="listbox" aria-labelledby={`${id}-l`} className={styles.lsMenu}>
            {options.map((o, i) => (
              <li key={o.value} role="option" aria-selected={o.value === value} data-active={i === active} onPointerEnter={() => setActive(i)} onClick={() => pick(i)}>
                <span>{o.label}</span>{o.value === value && <Check size={16} aria-hidden="true" />}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
