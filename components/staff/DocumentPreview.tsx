"use client";

import { useState } from "react";
import styles from "./Staff.module.css";

/** Shows a signed file on the page itself (image or PDF) with a new-tab link as the fallback. The link is short-lived. */
export function DocumentPreview({ url, path, title, openLabel, failedLabel }: { url: string; path: string; title: string; openLabel: string; failedLabel: string }) {
  const [failed, setFailed] = useState(false);
  const pdf = /\.pdf($|\?)/i.test(path);
  return (
    <figure className={styles.preview}>
      {failed ? <p className={styles.muted}>{failedLabel}</p>
        : pdf ? <iframe src={url} title={title} className={styles.previewFrame} onError={() => setFailed(true)} />
        // eslint-disable-next-line @next/next/no-img-element
        : <img src={url} alt={title} className={styles.previewImage} onError={() => setFailed(true)} />}
      <figcaption><a href={url} target="_blank" rel="noopener noreferrer">{openLabel}</a></figcaption>
    </figure>
  );
}
