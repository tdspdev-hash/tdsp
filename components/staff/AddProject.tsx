"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Plus } from "lucide-react";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { createClient } from "@/lib/supabase/client";
import { AdminModal } from "./Modal";
import styles from "./Staff.module.css";

type Dict = Dictionary["staff"]["panel"]["projectsReal"]["add"];

const slugFor = (title: string) =>
  `${title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").slice(0, 50).replace(/^-+|-+$/g, "") || "project"}-${crypto.randomUUID().slice(0, 6)}`;

/** Both languages are required. The database creates every new project as a draft owned by the person who added it. */
function ProjectFields({ d, onSaved }: { d: Dict; onSaved: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = Object.fromEntries([...new FormData(e.currentTarget)].map(([k, v]) => [k, String(v).trim()]));
    if (!data.title_sw || !data.title_en || !data.summary_sw || !data.summary_en) return setError(d.required);
    if (data.start_date && data.end_date && data.end_date < data.start_date) return setError(d.badDates);
    setBusy(true);
    setError(null);
    const { error: failed } = await createClient().rpc("staff_save_project" as never, {
      p_id: null,
      p_data: { ...data, slug: slugFor(data.title_en), stage: data.status === "ongoing" ? "running" : "proposal" },
    } as never);
    setBusy(false);
    if (failed) return setError(d.failed);
    onSaved();
  };

  const text = (name: string, label: string, max: number, required = false) => (
    <label>{label}<input name={name} maxLength={max} required={required} /></label>
  );
  const area = (name: string, label: string, max: number, required = false) => (
    <label>{label}<textarea name={name} rows={3} maxLength={max} required={required} /></label>
  );

  return (
    <form className={styles.form} onSubmit={save} noValidate>
      <p className={styles.hint}>{d.note}</p>
      {text("title_sw", d.titleSw, 200, true)}
      {text("title_en", d.titleEn, 200, true)}
      {area("summary_sw", d.summarySw, 300, true)}
      {area("summary_en", d.summaryEn, 300, true)}
      {area("description_sw", d.descriptionSw, 5000)}
      {area("description_en", d.descriptionEn, 5000)}
      {text("category", d.category, 100)}
      {text("location", d.location, 200)}
      <label>{d.start}<input type="date" name="start_date" /></label>
      <label>{d.end}<input type="date" name="end_date" /></label>
      <label>{d.status}<select name="status" defaultValue="planned"><option value="planned">{d.planned}</option><option value="ongoing">{d.ongoing}</option></select></label>
      {error && <p role="alert" className={styles.msg} data-tone="bad">{error}</p>}
      <button type="submit" className={`${styles.btn} ${styles.btnPrimary}`} disabled={busy}>{busy ? d.saving : d.save}</button>
    </form>
  );
}

export function AddProject({ d }: { d: Dict }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  return (
    <>
      {saved && <p role="status" className={styles.msg} data-tone="ok">{d.saved}</p>}
      <div className={styles.toolbar}>
        <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => { setSaved(false); setOpen(true); }}><Plus size={18} aria-hidden="true" /> {d.button}</button>
      </div>
      <AdminModal open={open} title={d.title} closeLabel={d.close} onClose={() => setOpen(false)}>
        <ProjectFields d={d} onSaved={() => { setOpen(false); setSaved(true); router.refresh(); }} />
      </AdminModal>
    </>
  );
}
