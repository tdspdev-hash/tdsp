"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { Search } from "lucide-react";
import styles from "./StaffShell.module.css";

type Item = { key: string; href: string; label: string };

/** Header search for the staff area. It searches the pages this person may open (the same list as the sidebar), nothing else: there is no data search. */
export function StaffSearch({ items, label, placeholder, none }: { items: readonly Item[]; label: string; placeholder: string; none: string }) {
  const router = useRouter();
  const id = useId();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const found = q.trim() ? items.filter((i) => i.label.toLowerCase().includes(q.trim().toLowerCase())) : [];
  const go = (href: string) => { setQ(""); setOpen(false); router.push(href); };
  return (
    <div className={styles.search} role="search" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <label htmlFor={id} className={styles.srOnly}>{label}</label>
      <Search size={18} aria-hidden="true" className={styles.searchIcon} />
      <input
        id={id} type="search" value={q} placeholder={placeholder} autoComplete="off" aria-controls={`${id}-list`}
        onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)}
        onKeyDown={(e) => { if (e.key === "Enter" && found[0]) { e.preventDefault(); go(found[0].href); } if (e.key === "Escape") { setQ(""); setOpen(false); } }}
      />
      {open && q.trim() && (
        <ul id={`${id}-list`} className={styles.results}>
          {found.length ? found.map((i) => <li key={i.key}><Link href={i.href} onClick={() => { setQ(""); setOpen(false); }}>{i.label}</Link></li>) : <li className={styles.none}>{none}</li>}
        </ul>
      )}
    </div>
  );
}
