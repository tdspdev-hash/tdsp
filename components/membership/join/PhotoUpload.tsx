"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Camera, Check, ImageUp, RefreshCw, Trash2, User } from "lucide-react";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { PHOTO_TYPES, checkPhoto, sniffPhoto } from "@/lib/membership/photo";
import styles from "./Photo.module.css";

export type PhotoStatus = "idle" | "uploading" | "failed" | "uploaded";

type Props = {
  /** Unique id prefix (labels and error ids). */
  id: string;
  file: File | null;
  onChange: (file: File | null) => void;
  dict: Pick<Dictionary["join"], "details" | "errors">;
  /** Upload progress, for a screen that uploads (the account page). Registration only selects. */
  status?: PhotoStatus;
  onRetry?: () => void;
  /** A validation message from the surrounding form (for example "please add your photograph"). */
  error?: string;
};

/**
 * Passport-photo picker: empty, selecting or capturing, rejected file, preview with replace/remove,
 * uploading, failed with retry, uploaded. It only chooses a file in the browser; uploading is done by
 * the caller to the PRIVATE bucket. The file is checked against lib/membership/photo.ts first.
 */
export function PhotoUpload({ id, file, onChange, dict, status = "idle", onRetry, error }: Props) {
  const d = dict.details;
  const e = dict.errors;
  const gallery = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const [rejected, setRejected] = useState<string | null>(null);
  const url = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  const choose = async (f: File | undefined) => {
    if (!f) return;
    const c = checkPhoto(f);
    if (c !== "ok" || !(await sniffPhoto(f))) {
      setRejected(c === "size" ? e.photoSize : c === "empty" ? e.photoEmpty : e.photoType);
      return;
    }
    setRejected(null);
    onChange(f);
  };
  const busy = status === "uploading";
  const message = rejected ?? error;
  const uploaded = status === "uploaded";

  return (
    <div className={`${styles.box} ${message ? styles.bad : file ? styles.ok : ""}`} aria-busy={busy || undefined}>
      <span className={styles.avatar}>
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element -- a local blob preview, not an optimisable asset
          <img src={url} alt={d.previewAlt} />
        ) : (
          <User size={46} strokeWidth={1.3} aria-hidden="true" />
        )}
      </span>
      {file && !uploaded && status === "idle" && <p className={styles.state}><Check size={18} strokeWidth={3} aria-hidden="true" /> {d.selected}</p>}
      {busy && <p className={styles.state} role="status"><span className={styles.spin} aria-hidden="true" /> {d.uploading}</p>}
      {uploaded && <p className={styles.state} role="status"><Check size={18} strokeWidth={3} aria-hidden="true" /> {d.uploaded}</p>}
      {status === "failed" && <p className={styles.err} role="alert">{d.failed}</p>}
      {message && <p id={`${id}-error`} className={styles.err} role="alert">{message}</p>}
      <p className={styles.hint}>{d.photoRules}</p>

      <input ref={gallery} id={id} type="file" accept={PHOTO_TYPES.join(",")} className={styles.hidden} aria-label={d.choose} aria-describedby={message ? `${id}-error` : undefined} onChange={(ev) => { choose(ev.target.files?.[0]); ev.target.value = ""; }} />
      <input ref={camera} type="file" accept={PHOTO_TYPES.join(",")} capture="user" className={styles.hidden} aria-label={d.capture} tabIndex={-1} onChange={(ev) => { choose(ev.target.files?.[0]); ev.target.value = ""; }} />

      <div className={styles.row}>
        {!uploaded && (
          <>
            <button type="button" className={styles.btn} disabled={busy} onClick={() => camera.current?.click()}><Camera size={18} aria-hidden="true" />{d.capture}</button>
            <button type="button" className={`${styles.btn} ${styles.plain}`} disabled={busy} onClick={() => gallery.current?.click()}>
              <ImageUp size={18} aria-hidden="true" />{file ? d.replace : d.choose}
            </button>
          </>
        )}
        {status === "failed" && onRetry && <button type="button" className={styles.btn} onClick={onRetry}><RefreshCw size={18} aria-hidden="true" />{d.retry}</button>}
        {file && !busy && !uploaded && <button type="button" className={`${styles.btn} ${styles.plain}`} onClick={() => { setRejected(null); onChange(null); }}><Trash2 size={18} aria-hidden="true" />{d.remove}</button>}
      </div>
    </div>
  );
}
