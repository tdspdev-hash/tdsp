"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, FileText, RefreshCw, Trash2, Upload } from "lucide-react";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { ID_DOC_TYPES, checkIdDocument, sniffIdDocument } from "@/lib/membership/idDocument";
import type { PhotoStatus } from "./PhotoUpload";
import styles from "./Photo.module.css";

type Props = {
  id: string;
  file: File | null;
  onChange: (file: File | null) => void;
  dict: Pick<Dictionary["join"], "details" | "errors">;
  /** Upload progress, for a screen that uploads (the account page). Registration only selects. */
  status?: PhotoStatus;
  onRetry?: () => void;
  /** A validation message from the surrounding form. */
  error?: string;
};

/**
 * Identification-document picker (scan or photo of the NIDA, Voter ID or Driving Licence). Same states and styles as the
 * passport-photo picker (PhotoUpload); it only chooses a file in the browser, the caller uploads it to the PRIVATE bucket.
 */
export function IdDocumentUpload({ id, file, onChange, dict, status = "idle", onRetry, error }: Props) {
  const d = dict.details;
  const e = dict.errors;
  const input = useRef<HTMLInputElement>(null);
  const [rejected, setRejected] = useState<string | null>(null);
  const isImage = !!file && file.type.startsWith("image/");
  const url = useMemo(() => (file && isImage ? URL.createObjectURL(file) : null), [file, isImage]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  const choose = async (f: File | undefined) => {
    if (!f) return;
    const c = checkIdDocument(f);
    if (c !== "ok" || !(await sniffIdDocument(f))) {
      setRejected(c === "size" ? e.idDocSize : c === "empty" ? e.idDocEmpty : e.idDocType);
      return;
    }
    setRejected(null);
    onChange(f);
  };
  const busy = status === "uploading";
  const uploaded = status === "uploaded";
  const message = rejected ?? error;

  return (
    <div className={`${styles.box} ${message ? styles.bad : file ? styles.ok : ""}`} aria-busy={busy || undefined} data-testid="id-document-upload">
      <span className={styles.avatar}>
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element -- a local blob preview, not an optimisable asset
          <img src={url} alt={d.idDocPreviewAlt} />
        ) : (
          <FileText size={46} strokeWidth={1.3} aria-hidden="true" />
        )}
      </span>
      {file && <p className={styles.hint} data-testid="id-document-name">{file.name}</p>}
      {file && !uploaded && status === "idle" && <p className={styles.state}><Check size={18} strokeWidth={3} aria-hidden="true" /> {d.idDocSelected}</p>}
      {busy && <p className={styles.state} role="status"><span className={styles.spin} aria-hidden="true" /> {d.idDocUploading}</p>}
      {uploaded && <p className={styles.state} role="status"><Check size={18} strokeWidth={3} aria-hidden="true" /> {d.idDocUploaded}</p>}
      {status === "failed" && <p className={styles.err} role="alert">{d.idDocFailed}</p>}
      {message && <p id={`${id}-error`} className={styles.err} role="alert">{message}</p>}
      <p className={styles.hint}>{d.idDocRules}</p>

      <input ref={input} id={id} type="file" accept={ID_DOC_TYPES.join(",")} className={styles.hidden} aria-label={d.idDocChoose} aria-describedby={message ? `${id}-error` : undefined} onChange={(ev) => { choose(ev.target.files?.[0]); ev.target.value = ""; }} />
      <div className={styles.row}>
        {!uploaded && (
          <button type="button" className={styles.btn} disabled={busy} onClick={() => input.current?.click()}>
            <Upload size={18} aria-hidden="true" />{file ? d.replace : d.idDocChoose}
          </button>
        )}
        {status === "failed" && onRetry && <button type="button" className={styles.btn} onClick={onRetry}><RefreshCw size={18} aria-hidden="true" />{d.retry}</button>}
        {file && !busy && !uploaded && <button type="button" className={`${styles.btn} ${styles.plain}`} onClick={() => { setRejected(null); onChange(null); }}><Trash2 size={18} aria-hidden="true" />{d.remove}</button>}
      </div>
    </div>
  );
}
