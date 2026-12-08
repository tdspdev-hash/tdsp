"use client";

import { Bookmark, BookmarkCheck, Share2 } from "lucide-react";
import { useState } from "react";
import { useSavedJobs } from "@/lib/jobs/useSavedJobs";
import styles from "./JobDetail.module.css";

/** Bookmark (kept for this browser tab session only, never a member account) and share (native sheet, else copy link). */
export function DetailActions({ id, title, save, saved, share, copied }: { id: string; title: string; save: string; saved: string; share: string; copied: string }) {
  const { saved: list, toggle } = useSavedJobs();
  const on = list.includes(id);
  const [done, setDone] = useState(false);
  const doShare = async () => {
    const url = window.location.href;
    if (typeof navigator.share === "function") { try { await navigator.share({ title, url }); return; } catch (e) { if ((e as Error).name === "AbortError") return; } }
    try { await navigator.clipboard.writeText(url); setDone(true); setTimeout(() => setDone(false), 3000); } catch { setDone(false); }
  };
  return (
    <div className={styles.actions}>
      <button type="button" aria-pressed={on} aria-label={on ? saved : save} onClick={() => toggle(id)}>{on ? <BookmarkCheck size={22} aria-hidden="true" /> : <Bookmark size={22} aria-hidden="true" />}</button>
      <button type="button" aria-label={share} onClick={doShare}><Share2 size={22} aria-hidden="true" /></button>
      {done && <span role="status" className={styles.copied}>{copied}</span>}
    </div>
  );
}
