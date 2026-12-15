"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { FundUseLine, FundUseProject, FundingProject } from "@/lib/data/staff";
import { formatTzs } from "@/lib/funding/format";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { AdminConfirmDialog } from "./ConfirmDialog";
import styles from "./Staff.module.css";

type Dict = Dictionary["staff"]["panel"]["funding"]["use"];
type Common = Dictionary["staff"]["panel"]["confirm"];
type Message = { tone: "ok" | "bad"; text: string } | null;
const digits = (v: string) => v.replace(/[,\s]/g, "");

/**
 * "How the funds were used" for one project (migration 0028). Lines are typed from TDSP's records by funding.manage; a DIFFERENT
 * person with funding.verify publishes the statement. The database enforces every rule (the cap, the lock while public, the
 * second person); this panel only reports what the database decided.
 */
export function FundUsePanel({ lang, project, meta, lines, d, c }: { lang: Locale; project: FundingProject; meta: FundUseProject | undefined; lines: FundUseLine[]; d: Dict; c: Common }) {
  const router = useRouter();
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [sw, setSw] = useState("");
  const [en, setEn] = useState("");
  const [amount, setAmount] = useState("");
  const [order, setOrder] = useState("0");
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [message, setMessage] = useState<Message>(null);
  const published = Boolean(meta?.publishedAt);
  const completed = Boolean(meta?.completed);
  const mine = lines.filter((l) => l.projectId === project.id);
  const used = mine.reduce((t, l) => t + l.amount, 0);

  const fail = (err: { message: string }) => {
    const key = (Object.keys(d.errors) as (keyof typeof d.errors)[]).find((k) => err.message.includes(k));
    setMessage({ tone: "bad", text: key ? d.errors[key] : d.failed });
  };
  const open = (l?: FundUseLine) => { setEditing(l ? l.id : "new"); setSw(l?.descSw ?? ""); setEn(l?.descEn ?? ""); setAmount(l ? String(l.amount) : ""); setOrder(String(l?.order ?? mine.length)); setMessage(null); };
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = digits(amount);
    if (!sw.trim() || !en.trim()) return setMessage({ tone: "bad", text: d.badDesc });
    if (!/^[1-9]\d{0,12}$/.test(raw)) return setMessage({ tone: "bad", text: d.badAmount });
    setBusy(true); setMessage(null);
    const { error } = await createClient().rpc("staff_upsert_project_fund_use", { p_id: editing === "new" ? null : editing, p_project: project.id, p_desc_sw: sw.trim(), p_desc_en: en.trim(), p_amount: Number(raw), p_sort: Math.min(Math.max(Number(order) || 0, 0), 1000) });
    setBusy(false);
    if (error) return fail(error);
    setEditing(null); setMessage({ tone: "ok", text: d.saved }); router.refresh();
  };
  const remove = async (id: string) => {
    setBusy(true); setMessage(null);
    const { error } = await createClient().rpc("staff_delete_project_fund_use", { p_id: id });
    setBusy(false);
    if (error) return fail(error);
    setMessage({ tone: "ok", text: d.removed }); router.refresh();
  };
  const publish = async (on: boolean) => {
    setAsking(false); setBusy(true); setMessage(null);
    const { error } = await createClient().rpc("staff_publish_project_fund_use", { p_project: project.id, p_publish: on });
    setBusy(false);
    if (error) return fail(error);
    setMessage({ tone: "ok", text: on ? d.published : d.unpublished }); router.refresh();
  };

  return (
    <section className={styles.form} aria-label={d.title} data-testid="fund-use-panel">
      <h3>{d.title}</h3>
      <p className={styles.hint}>{d.intro}</p>
      {!completed && <p className={styles.hint} data-testid="fund-use-not-completed">{d.notCompleted}</p>}
      <p className={styles.hint}>{d.collected}: {formatTzs(project.verified)} · {d.used}: {formatTzs(used)} · {published ? d.public : d.notPublic}</p>
      {mine.length === 0 ? <p className={styles.hint}>{d.none}</p> : (
        <ul className={styles.hint} style={{ display: "grid", gap: "0.5rem", paddingLeft: "1.1rem" }}>
          {mine.map((l) => (
            <li key={l.id}>
              <strong>{lang === "sw" ? l.descSw : l.descEn}</strong> · {formatTzs(l.amount)}
              {!published && (
                <>
                  {" "}<button type="button" className={styles.btn} disabled={busy} onClick={() => open(l)}>{d.edit}</button>
                  {" "}<button type="button" className={styles.btn} disabled={busy} onClick={() => void remove(l.id)}>{d.remove}</button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {published && <p className={styles.hint}>{d.lockedNote}</p>}
      {!published && editing === null && <button type="button" className={styles.btn} onClick={() => open()}>{d.add}</button>}
      {!published && editing !== null && (
        <form className={styles.form} onSubmit={save} noValidate>
          <label>{d.descSw}<input value={sw} maxLength={300} onChange={(e) => setSw(e.target.value)} /></label>
          <label>{d.descEn}<input value={en} maxLength={300} onChange={(e) => setEn(e.target.value)} /></label>
          <label>{d.amount}<input inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
          <label>{d.order}<input inputMode="numeric" value={order} onChange={(e) => setOrder(e.target.value)} /></label>
          <button type="submit" className={`${styles.btn} ${styles.btnPrimary}`} disabled={busy}>{d.save}</button>
          <button type="button" className={styles.btn} onClick={() => setEditing(null)}>{d.cancel}</button>
        </form>
      )}
      {published
        ? <button type="button" className={styles.btn} disabled={busy} onClick={() => void publish(false)}>{d.unpublish}</button>
        : completed && mine.length > 0 && <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} disabled={busy} onClick={() => setAsking(true)}>{d.publish}</button>}
      {message && <p role="status" className={styles.msg} data-tone={message.tone}>{message.text}</p>}
      <AdminConfirmDialog open={asking} title={d.publishConfirmTitle} text={d.publishConfirmText} yes={c.yes} no={c.no} onYes={() => void publish(true)} onNo={() => setAsking(false)} />
    </section>
  );
}
