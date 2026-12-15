"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { ProviderCategory, StaffProvider } from "@/lib/data/staff";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import type { Locale } from "@/lib/i18n/config";
import { AdminConfirmDialog } from "./ConfirmDialog";
import { AdminDataTable, type DataLabels } from "./DataTable";
import { AdminModal } from "./Modal";
import styles from "./Staff.module.css";

type Dict = Dictionary["staff"]["panel"]["providers"];
type Common = Dictionary["staff"]["panel"]["confirm"];
type Message = { tone: "ok" | "bad"; text: string } | null;
const VERIFICATIONS = ["unverified", "verified", "suspended"] as const;
const PUBLICATIONS = ["draft", "published", "archived"] as const;
const BLANK: StaffProvider = { id: "", name: "", category: "", descSw: "", descEn: "", region: null, district: null, phone: "", email: "", contactPublic: false, verification: "unverified", publication: "draft" };

/** Adds a provider, or edits one. Region and district are kept as stored: those lists are not filled in yet. */
function DetailsForm({ row, d, categories, lang }: { row: StaffProvider; d: Dict; categories: ProviderCategory[]; lang: Locale }) {
  const router = useRouter();
  const [value, setValue] = useState(row);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message>(null);
  const set = (patch: Partial<StaffProvider>) => setValue((v) => ({ ...v, ...patch }));
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const phone = value.phone.replace(/\s/g, "");
    const email = value.email.trim();
    if (value.name.trim().length < 2 || !value.category) return setMessage({ tone: "bad", text: d.missing });
    if (phone && !/^\+255\d{9}$/.test(phone)) return setMessage({ tone: "bad", text: d.badPhone });
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return setMessage({ tone: "bad", text: d.badEmail });
    setBusy(true);
    setMessage(null);
    const { error } = await createClient().rpc("staff_upsert_provider", { p_id: row.id || null, p_name: value.name, p_category: value.category, p_desc_sw: value.descSw, p_desc_en: value.descEn, p_region: value.region, p_district: value.district, p_phone: phone || null, p_email: email || null, p_contact_public: value.contactPublic });
    setBusy(false);
    if (error) return setMessage({ tone: "bad", text: d.failed });
    setMessage({ tone: "ok", text: row.id ? d.saved : d.added });
    if (!row.id) setValue(BLANK);
    router.refresh();
  };
  return (
    <form className={styles.form} onSubmit={save} noValidate aria-label={row.id ? d.edit : d.add}>
      <label>{d.name}<input value={value.name} maxLength={200} onChange={(e) => set({ name: e.target.value })} /></label>
      <label>{d.category}<select value={value.category} onChange={(e) => set({ category: e.target.value })}><option value="">{d.choose}</option>{categories.map((c) => <option key={c.key} value={c.key}>{lang === "sw" ? c.nameSw : c.nameEn}</option>)}</select></label>
      <label>{d.descSw}<textarea rows={3} maxLength={1000} value={value.descSw} onChange={(e) => set({ descSw: e.target.value })} /></label>
      <label>{d.descEn}<textarea rows={3} maxLength={1000} value={value.descEn} onChange={(e) => set({ descEn: e.target.value })} /></label>
      <label>{d.phone}<input type="tel" value={value.phone} maxLength={16} placeholder="+255" onChange={(e) => set({ phone: e.target.value })} /></label>
      <label>{d.email}<input type="email" value={value.email} maxLength={254} onChange={(e) => set({ email: e.target.value })} /></label>
      <label className={styles.check}><input type="checkbox" checked={value.contactPublic} onChange={(e) => set({ contactPublic: e.target.checked })} /><span>{d.consent}</span></label>
      <button type="submit" className={`${styles.btn} ${styles.btnPrimary}`} disabled={busy}>{busy ? d.saving : row.id ? d.save : d.add}</button>
      {message && <p role="status" className={styles.msg} data-tone={message.tone}>{message.text}</p>}
    </form>
  );
}

/** Verification and publication are separate decisions; publishing asks first. */
function StatusForm({ row, d, c }: { row: StaffProvider; d: Dict; c: Common }) {
  const router = useRouter();
  const [verification, setVerification] = useState(row.verification);
  const [publication, setPublication] = useState(row.publication);
  const [note, setNote] = useState("");
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message>(null);
  const run = async () => {
    setAsking(false);
    setBusy(true);
    const { error } = await createClient().rpc("staff_set_provider_status", { p_id: row.id, p_verification: verification, p_publication: publication, p_note: note.trim() || undefined });
    setBusy(false);
    setMessage(error ? { tone: "bad", text: d.failed } : { tone: "ok", text: d.statusSaved });
    if (!error) router.refresh();
  };
  const submit = () => {
    setMessage(null);
    if (verification === "suspended" && publication === "published") return setMessage({ tone: "bad", text: d.suspendedPublish });
    if (publication === "published" && row.publication !== "published") setAsking(true); else void run();
  };
  return (
    <div className={styles.form}>
      <label>{d.verificationLabel}<select value={verification} onChange={(e) => setVerification(e.target.value)}>{VERIFICATIONS.map((v) => <option key={v} value={v}>{d.verification[v]}</option>)}</select></label>
      <label>{d.publicationLabel}<select value={publication} onChange={(e) => setPublication(e.target.value)}>{PUBLICATIONS.map((v) => <option key={v} value={v}>{d.publication[v]}</option>)}</select></label>
      <label>{d.note}<input value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} /></label>
      <button type="button" className={styles.btn} disabled={busy} onClick={submit}>{d.saveStatus}</button>
      {message && <p role="status" className={styles.msg} data-tone={message.tone}>{message.text}</p>}
      <AdminConfirmDialog open={asking} title={d.confirmTitle} text={d.confirmText} yes={c.yes} no={c.no} onYes={run} onNo={() => setAsking(false)} />
    </div>
  );
}

export function ProvidersAdmin({ lang, d, c, labels, rows, categories }: { lang: Locale; d: Dict; c: Common; labels: DataLabels; rows: StaffProvider[]; categories: ProviderCategory[] }) {
  const [adding, setAdding] = useState(false);
  const columns = (["name", "category", "verification", "contact"] as const).map((key) => ({ key, label: d.cols[key] }));
  const categoryName = (key: string) => { const found = categories.find((x) => x.key === key); return found ? (lang === "sw" ? found.nameSw : found.nameEn) : key; };
  const data = rows.map((r) => ({
    id: r.id,
    filter: r.publication,
    status: { label: d.publication[r.publication as keyof Dict["publication"]] ?? r.publication, tone: (r.publication === "published" ? "ok" : r.publication === "draft" ? "wait" : "bad") as "ok" | "bad" | "wait" },
    cells: { name: r.name, category: categoryName(r.category), verification: d.verification[r.verification as keyof Dict["verification"]] ?? r.verification, contact: r.phone || r.email || "-" },
  }));
  return (
    <>
      <div className={styles.toolbar}>
        {categories.length === 0 ? <p className={styles.empty} data-testid="no-categories">{d.noCategories}</p>
          : <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} aria-haspopup="dialog" onClick={() => setAdding(true)}>{d.add}</button>}
      </div>
      {rows.length === 0 ? <p className={styles.empty}>{d.empty}</p> : (
        <AdminDataTable columns={columns} rows={data} labels={labels} filters={PUBLICATIONS.map((v) => ({ value: v, label: d.publication[v] }))}
          modalTitle={(id) => rows.find((r) => r.id === id)?.name ?? ""}
          renderActions={(id) => { const row = rows.find((r) => r.id === id)!; return <><section><h3>{d.verificationLabel} / {d.publicationLabel}</h3><StatusForm row={row} d={d} c={c} /></section><section><h3>{d.edit}</h3><DetailsForm row={row} d={d} categories={categories} lang={lang} /></section></>; }} />
      )}
      <AdminModal open={adding} title={d.add} closeLabel={labels.close} onClose={() => setAdding(false)}>
        <DetailsForm row={BLANK} d={d} categories={categories} lang={lang} />
      </AdminModal>
    </>
  );
}
