"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Upload } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { DocumentCategory, StaffDocumentRow } from "@/lib/data/staff";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import type { Locale } from "@/lib/i18n/config";
import { AdminConfirmDialog } from "./ConfirmDialog";
import { AdminDataTable, type DataLabels } from "./DataTable";
import { AdminModal } from "./Modal";
import styles from "./Staff.module.css";

type Dict = Dictionary["staff"]["panel"]["documents"];
type Common = Dictionary["staff"]["panel"]["confirm"];
type Message = { tone: "ok" | "bad"; text: string } | null;
const MAX = 10 * 1024 * 1024;
const size = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const tone = (s: string) => (s === "published" ? "ok" : s === "draft" ? "wait" : "bad") as "ok" | "bad" | "wait";

/** Download, publish and unpublish for one document. Publishing asks first: anyone can then download it. */
function DocumentActions({ doc, d, c, lang }: { doc: StaffDocumentRow; d: Dict; c: Common; lang: Locale }) {
  const router = useRouter();
  const [message, setMessage] = useState<Message>(null);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const download = async () => {
    const { data, error } = await createClient().storage.from("documents").createSignedUrl(doc.path, 60);
    if (error || !data) return setMessage({ tone: "bad", text: d.failed });
    window.open(data.signedUrl, "_blank", "noopener");
  };
  const setStatus = async (status: "published" | "archived") => {
    setAsking(false); setBusy(true); setMessage(null);
    const { error } = await createClient().rpc("staff_set_document_status", { p_id: doc.id, p_status: status });
    setBusy(false);
    setMessage(error ? { tone: "bad", text: d.failed } : { tone: "ok", text: status === "published" ? d.publishedNow : d.archived });
    if (!error) router.refresh();
  };
  return (
    <>
      <dl className={styles.private}>
        <dt>{d.cols.title}</dt><dd>{lang === "sw" ? doc.titleSw : doc.titleEn}</dd>
        {doc.code && <><dt>{d.cols.code}</dt><dd>{doc.code}</dd></>}
        <dt>{d.cols.version}</dt><dd>{doc.version || "-"}</dd>
        <dt>{d.cols.format}</dt><dd>{doc.format.toUpperCase() || "-"}</dd>
        <dt>{d.cols.size}</dt><dd>{size(doc.size)}</dd>
        <dt>{d.statusCol}</dt><dd><span className={styles.badge} data-tone={tone(doc.status)}>{d.statusLabels[doc.status]}</span></dd>
        {doc.createdBy && <><dt>{d.createdBy}</dt><dd>{doc.createdBy}</dd></>}
        {(lang === "sw" ? doc.descSw : doc.descEn) && <><dt>{d.descEn}</dt><dd>{lang === "sw" ? doc.descSw : doc.descEn}</dd></>}
      </dl>
      <div className={styles.dialogActions} style={{ justifyContent: "flex-start" }}>
        {doc.path && <button type="button" className={styles.btn} onClick={download}>{d.download}</button>}
        {doc.status !== "published" && <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} disabled={busy} onClick={() => setAsking(true)}>{d.publishNow}</button>}
        {doc.status === "published" && <button type="button" className={styles.btn} disabled={busy} onClick={() => setStatus("archived")}>{d.archive}</button>}
      </div>
      {message && <p role="status" className={styles.msg} data-tone={message.tone}>{message.text}</p>}
      <AdminConfirmDialog open={asking} title={d.confirmTitle} text={d.confirmText} yes={c.yes} no={c.no} onYes={() => setStatus("published")} onNo={() => setAsking(false)} />
    </>
  );
}

/** Uploads a new document: the record, the file under the record's own folder, the version, and (if asked) publishing. */
function UploadForm({ d, c, categories, lang, drafts }: { d: Dict; c: Common; categories: DocumentCategory[]; lang: Locale; drafts: boolean }) {
  const router = useRouter();
  const [titleSw, setTitleSw] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [descSw, setDescSw] = useState("");
  const [descEn, setDescEn] = useState("");
  const [category, setCategory] = useState("");
  const [code, setCode] = useState("");
  const [version, setVersion] = useState("1.0");
  const [file, setFile] = useState<File | null>(null);
  const [publish, setPublish] = useState(false);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message>(null);

  const ext = file?.name.toLowerCase().endsWith(".docx") ? "docx" : file?.name.toLowerCase().endsWith(".pdf") ? "pdf" : null;
  const run = async () => {
    setAsking(false);
    if (!file || !ext) return;
    setBusy(true);
    const supabase = createClient();
    const fail = () => { setBusy(false); setMessage({ tone: "bad", text: d.failed }); };
    // 1. record, 2. upload the file under the record's own folder, 3. register the version, 4. publish if asked.
    const created = await supabase.rpc("staff_upsert_document", { p_id: null, p_title_sw: titleSw, p_title_en: titleEn, p_desc_sw: descSw.trim(), p_desc_en: descEn.trim(), p_category: category || null, p_code: code.trim() });
    if (created.error?.code === "23505") { setBusy(false); return setMessage({ tone: "bad", text: d.duplicateCode }); }
    if (created.error || !created.data) return fail();
    const id = created.data, versionId = crypto.randomUUID();
    const type = ext === "pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    if ((await supabase.storage.from("documents").upload(`${id}/${versionId}.${ext}`, file, { contentType: type })).error) return fail();
    if ((await supabase.rpc("staff_add_document_version", { p_document: id, p_version_id: versionId, p_version_label: version, p_file_format: ext, p_size: file.size })).error) return fail();
    if (publish && (await supabase.rpc("staff_set_document_status", { p_id: id, p_status: "published" })).error) return fail();
    setBusy(false);
    setMessage({ tone: "ok", text: publish ? d.published : d.draft });
    setTitleSw(""); setTitleEn(""); setDescSw(""); setDescEn(""); setCode(""); setFile(null); setPublish(false);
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
    <>
      <form className={styles.form} onSubmit={submit} noValidate aria-label={d.uploadTitle}>
        <label>{d.titleSw}<input value={titleSw} maxLength={200} onChange={(e) => setTitleSw(e.target.value)} /></label>
        <label>{d.titleEn}<input value={titleEn} maxLength={200} onChange={(e) => setTitleEn(e.target.value)} /></label>
        <label>{d.code}<input value={code} maxLength={60} placeholder="TDSP-FIN-POL-001" onChange={(e) => setCode(e.target.value)} /></label>
        <label>{d.version}<input value={version} maxLength={30} onChange={(e) => setVersion(e.target.value)} /></label>
        {categories.length > 0 && <label>{d.category}<select value={category} onChange={(e) => setCategory(e.target.value)}><option value="">{d.noCategory}</option>{categories.map((x) => <option key={x.key} value={x.key}>{lang === "sw" ? x.nameSw : x.nameEn}</option>)}</select></label>}
        <label>{d.descSw}<textarea rows={2} maxLength={1000} value={descSw} onChange={(e) => setDescSw(e.target.value)} /></label>
        <label>{d.descEn}<textarea rows={2} maxLength={1000} value={descEn} onChange={(e) => setDescEn(e.target.value)} /></label>
        <label>{d.file}<input type="file" accept=".pdf,.docx" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></label>
        <label className={styles.check}><input type="checkbox" checked={publish} onChange={(e) => setPublish(e.target.checked)} /><span>{d.publish}</span></label>
        <button type="submit" className={`${styles.btn} ${styles.btnPrimary}`} disabled={busy}><Upload size={18} aria-hidden="true" /> {busy ? d.uploading : d.upload}</button>
        {message && <p role="status" className={styles.msg} data-tone={message.tone}>{message.text}</p>}
        {message?.tone === "ok" && !publish && !drafts && <p className={styles.muted}>{d.draftsMissing}</p>}
      </form>
      <AdminConfirmDialog open={asking} title={d.confirmTitle} text={d.confirmText} yes={c.yes} no={c.no} onYes={run} onNo={() => setAsking(false)} />
    </>
  );
}

export function DocumentsAdmin({ lang, d, c, labels, rows, categories, drafts }: { lang: Locale; d: Dict; c: Common; labels: DataLabels; rows: StaffDocumentRow[]; categories: DocumentCategory[]; drafts: boolean }) {
  const [uploading, setUploading] = useState(false);
  const columns = (["title", "code", "version", "format", "size"] as const).map((key) => ({ key, label: d.cols[key] }));
  const title = (r: StaffDocumentRow) => (lang === "sw" ? r.titleSw : r.titleEn);
  const data = rows.map((r) => ({ id: r.id, filter: r.status, status: { label: d.statusLabels[r.status], tone: tone(r.status) }, cells: { title: title(r), code: r.code ?? "-", version: r.version, format: r.format.toUpperCase(), size: size(r.size) } }));
  return (
    <>
      <div className={styles.toolbar}>
        <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} aria-haspopup="dialog" onClick={() => setUploading(true)}><Upload size={18} aria-hidden="true" /> {d.uploadTitle}</button>
      </div>
      {!drafts && <p className={styles.msg} data-tone="bad" role="status">{d.draftsMissing}</p>}
      {rows.length === 0 ? <p className={styles.empty}>{d.empty}</p> : (
        <AdminDataTable columns={columns} rows={data} labels={labels} filters={drafts ? (["draft", "published", "archived"] as const).map((v) => ({ value: v, label: d.statusLabels[v] })) : undefined}
          modalTitle={(id) => { const r = rows.find((x) => x.id === id); return r ? title(r) : d.detailsTitle; }}
          renderActions={(id) => { const doc = rows.find((r) => r.id === id); return doc ? <DocumentActions doc={doc} d={d} c={c} lang={lang} /> : null; }} />
      )}
      <AdminModal open={uploading} title={d.uploadTitle} closeLabel={labels.close} onClose={() => setUploading(false)}>
        <UploadForm d={d} c={c} categories={categories} lang={lang} drafts={drafts} />
      </AdminModal>
    </>
  );
}
