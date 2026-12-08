"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Upload } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { StaffDocument } from "@/lib/data/staff";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import type { Locale } from "@/lib/i18n/config";
import { AdminConfirmDialog } from "./ConfirmDialog";
import { AdminDataTable, type DataLabels } from "./DataTable";
import styles from "./Staff.module.css";

type Dict = Dictionary["staff"]["panel"]["documents"];
type Common = Dictionary["staff"]["panel"]["confirm"];
const MAX = 10 * 1024 * 1024;
const size = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

function Row({ doc, d }: { doc: StaffDocument; d: Dict }) {
  const router = useRouter();
  const [message, setMessage] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);
  const download = async () => {
    const { data, error } = await createClient().storage.from("documents").createSignedUrl(doc.path, 60);
    if (error || !data) return setMessage({ tone: "bad", text: d.failed });
    window.open(data.signedUrl, "_blank", "noopener");
  };
  const unpublish = async () => {
    const { error } = await createClient().rpc("staff_set_document_status", { p_id: doc.id, p_status: "archived" });
    setMessage(error ? { tone: "bad", text: d.failed } : { tone: "ok", text: d.archived });
    if (!error) router.refresh();
  };
  return (
    <div className={styles.form}>
      <button type="button" className={styles.btn} onClick={download}>{d.download}</button>
      <button type="button" className={styles.btn} onClick={unpublish}>{d.archive}</button>
      {message && <p role="status" className={styles.msg} data-tone={message.tone}>{message.text}</p>}
    </div>
  );
}

function UploadForm({ d, c }: { d: Dict; c: Common }) {
  const router = useRouter();
  const [titleSw, setTitleSw] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [code, setCode] = useState("");
  const [version, setVersion] = useState("1.0");
  const [file, setFile] = useState<File | null>(null);
  const [publish, setPublish] = useState(false);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);

  const ext = file?.name.toLowerCase().endsWith(".docx") ? "docx" : file?.name.toLowerCase().endsWith(".pdf") ? "pdf" : null;
  const run = async () => {
    setAsking(false);
    if (!file || !ext) return;
    setBusy(true);
    const supabase = createClient();
    const fail = () => { setBusy(false); setMessage({ tone: "bad", text: d.failed }); };
    // 1. record, 2. upload the file under the record's own folder, 3. register the version, 4. publish if asked.
    const created = await supabase.rpc("staff_upsert_document", { p_id: null, p_title_sw: titleSw, p_title_en: titleEn, p_desc_sw: "", p_desc_en: "", p_category: null, p_code: code.trim() });
    if (created.error?.code === "23505") { setBusy(false); return setMessage({ tone: "bad", text: d.duplicateCode }); }
    if (created.error || !created.data) return fail();
    const id = created.data, versionId = crypto.randomUUID();
    const type = ext === "pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    if ((await supabase.storage.from("documents").upload(`${id}/${versionId}.${ext}`, file, { contentType: type })).error) return fail();
    if ((await supabase.rpc("staff_add_document_version", { p_document: id, p_version_id: versionId, p_version_label: version, p_file_format: ext, p_size: file.size })).error) return fail();
    if (publish && (await supabase.rpc("staff_set_document_status", { p_id: id, p_status: "published" })).error) return fail();
    setBusy(false);
    setMessage({ tone: "ok", text: publish ? d.published : d.draft });
    setTitleSw(""); setTitleEn(""); setCode(""); setFile(null);
    router.refresh();
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    if (!titleSw.trim() || !titleEn.trim() || code.trim().length < 3 || !version.trim() || !file) return setMessage({ tone: "bad", text: d.missing });
    if (!ext || file.size > MAX) return setMessage({ tone: "bad", text: d.badFile });
    if (publish) setAsking(true); else void run();
  };

  return (
    <section className={styles.section}>
      <h2>{d.uploadTitle}</h2>
      <form className={styles.form} onSubmit={submit} noValidate>
        <label>{d.titleSw}<input value={titleSw} maxLength={200} onChange={(e) => setTitleSw(e.target.value)} /></label>
        <label>{d.titleEn}<input value={titleEn} maxLength={200} onChange={(e) => setTitleEn(e.target.value)} /></label>
        <label>{d.code}<input value={code} maxLength={60} placeholder="TDSP-FIN-POL-001" onChange={(e) => setCode(e.target.value)} /></label>
        <label>{d.version}<input value={version} maxLength={30} onChange={(e) => setVersion(e.target.value)} /></label>
        <label>{d.file}<input type="file" accept=".pdf,.docx" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></label>
        <label className={styles.check}><input type="checkbox" checked={publish} onChange={(e) => setPublish(e.target.checked)} /><span>{d.publish}</span></label>
        <button type="submit" className={`${styles.btn} ${styles.btnPrimary}`} disabled={busy}><Upload size={18} aria-hidden="true" /> {busy ? d.uploading : d.upload}</button>
        {message && <p role="status" className={styles.msg} data-tone={message.tone}>{message.text}</p>}
      </form>
      <AdminConfirmDialog open={asking} title={d.confirmTitle} text={d.confirmText} yes={c.yes} no={c.no} onYes={run} onNo={() => setAsking(false)} />
    </section>
  );
}

export function DocumentsAdmin({ lang, d, c, labels, rows }: { lang: Locale; d: Dict; c: Common; labels: DataLabels; rows: StaffDocument[] }) {
  const columns = (["title", "code", "version", "format", "size"] as const).map((key) => ({ key, label: d.cols[key] }));
  const data = rows.map((r) => ({ id: r.id, cells: { title: lang === "sw" ? r.titleSw : r.titleEn, code: r.code ?? "-", version: r.version, format: r.format.toUpperCase(), size: size(r.size) } }));
  return (
    <>
      {rows.length === 0 ? <p className={styles.empty}>{d.empty}</p> : <AdminDataTable columns={columns} rows={data} labels={labels} renderActions={(id) => <Row doc={rows.find((r) => r.id === id)!} d={d} />} />}
      <UploadForm d={d} c={c} />
    </>
  );
}
