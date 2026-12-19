"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { BadgeCheck, FileText, Info, Layers, Mail, Phone, Search, Send, Tag, X } from "lucide-react";
import type { Provider } from "@/lib/data/providers";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import styles from "./PublishedProviders.module.css";

type Labels = Dictionary["providersPage"]["list"];

const initials = (n: string) => n.replace(/^DEMO\s+/i, "").split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

/** Search, service-type filter and details for the providers staff published. Contacts arrive only when the provider agreed (the database decides). */
export function PublishedProviders({ providers, labels, contactHref }: { providers: Provider[]; labels: Labels; contactHref: string }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const categories = useMemo(() => [...new Set(providers.map((p) => p.category))].sort((a, b) => a.localeCompare(b)), [providers]);
  const found = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return providers.filter((p) => (!cat || p.category === cat) && (!needle || p.name.toLowerCase().includes(needle)));
  }, [providers, q, cat]);
  const opened = providers.find((p) => p.id === openId) ?? null;
  const filtered = !!(q || cat);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (opened && !d.open) d.showModal();
    if (!opened && d.open) d.close();
    // The page behind the dialog must not scroll while it is open.
    document.body.style.overflow = opened ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [opened]);

  const badge = (p: Provider) => (p.verified ? <span className={styles.badge}><BadgeCheck size={14} aria-hidden="true" /> {labels.verified}</span> : <span className={`${styles.badge} ${styles.plain}`}>{labels.unverified}</span>);

  return (
    <>
      <div className={styles.tools}>
        <label className={styles.search}><span className={styles.sr}>{labels.search}</span><Search size={18} aria-hidden="true" />
          <input type="search" value={q} placeholder={labels.search} onChange={(e) => setQ(e.target.value)} /></label>
        <label className={styles.select}><span className={styles.sr}>{labels.category}</span>
          <select value={cat} onChange={(e) => setCat(e.target.value)}><option value="">{labels.allCategories}</option>{categories.map((c) => <option key={c} value={c}>{c}</option>)}</select></label>
        <button type="button" className={styles.clear} onClick={() => { setQ(""); setCat(""); }} disabled={!filtered}>{labels.clear}</button>
      </div>
      <p className={styles.count} role="status">{found.length === 1 ? labels.countOne : labels.count.replace("{n}", String(found.length))}</p>

      {found.length === 0 ? <p className={styles.empty}>{labels.none}</p> : (
        <ul className={styles.grid} data-testid="providers">
          {found.map((p) => (
            <li key={p.id} className={styles.card}>
              <div className={styles.top}><span className={styles.avatar} aria-hidden="true">{initials(p.name)}</span>
                <div><h3>{p.name}</h3><p className={styles.cat}>{p.category}</p></div></div>
              {badge(p)}
              {p.description && <p className={styles.desc}>{p.description}</p>}
              {(p.phone || p.email) && (
                <p className={styles.contact}>
                  {p.phone && <a href={`tel:${p.phone}`}><Phone size={14} aria-hidden="true" /> {p.phone}</a>}
                  {p.email && <a href={`mailto:${p.email}`}><Mail size={14} aria-hidden="true" /> {p.email}</a>}
                </p>
              )}
              <button type="button" className={styles.view} onClick={() => setOpenId(p.id)}>{labels.view}</button>
            </li>
          ))}
        </ul>
      )}

      <dialog ref={dialog} className={styles.dialog} aria-labelledby="pp-title" onClose={() => setOpenId(null)} onClick={(e) => { if (e.target === dialog.current) setOpenId(null); }}>
        {opened && (
          <div className={styles.sheet}>
            <header className={styles.dhead}><h3 id="pp-title">{labels.details}</h3>
              <button type="button" className={styles.x} aria-label={labels.close} onClick={() => setOpenId(null)}><X size={20} aria-hidden="true" /></button></header>
            <div className={styles.dbody}>
              <div className={styles.ident}>
                <span className={styles.bigAvatar} aria-hidden="true">{initials(opened.name)}</span>
                <div className={styles.identText}>
                  <h4 className={styles.pname}>{opened.name}</h4>
                  {badge(opened)}
                  <p className={styles.catLine}><Tag size={15} aria-hidden="true" /> {opened.category}</p>
                </div>
              </div>
              <section className={styles.block}>
                <FileText size={20} aria-hidden="true" />
                <div><h5>{labels.about}</h5><p>{opened.description || labels.noDescription}</p></div>
              </section>
              <section className={styles.block}>
                <Layers size={20} aria-hidden="true" />
                <div><h5>{labels.serviceCategory}</h5><p>{opened.category}</p></div>
              </section>
              {opened.phone || opened.email ? (
                <section className={styles.block}>
                  <Phone size={20} aria-hidden="true" />
                  <div><h5>{labels.contactTitle}</h5>
                    <p className={styles.contact}>
                      {opened.phone && <a href={`tel:${opened.phone}`}><Phone size={14} aria-hidden="true" /> {opened.phone}</a>}
                      {opened.email && <a href={`mailto:${opened.email}`}><Mail size={14} aria-hidden="true" /> {opened.email}</a>}
                    </p></div>
                </section>
              ) : (
                <section className={styles.notice} role="note">
                  <Info size={22} aria-hidden="true" />
                  <div><h5>{labels.contactTitle}</h5><p>{labels.noContact}</p></div>
                </section>
              )}
              <p className={styles.fine}>{labels.disclaimer}</p>
            </div>
            <footer className={styles.actions}>
              <button type="button" className={styles.closeBtn} onClick={() => setOpenId(null)}>{labels.close}</button>
              <Link href={contactHref} className={styles.ask}><Send size={18} aria-hidden="true" /> {labels.ask}</Link>
            </footer>
          </div>
        )}
      </dialog>
    </>
  );
}
