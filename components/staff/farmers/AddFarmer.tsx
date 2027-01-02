"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Plus } from "lucide-react";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { createClient } from "@/lib/supabase/client";
import { AdminModal } from "../Modal";
import styles from "../Staff.module.css";

type D = Dictionary["staff"]["panel"]["farmers"]["add"];
export type Places = { regions: { id: number; name: string }[]; districts: { id: number; regionId: number; name: string }[] };

function Fields({ d, places, onSaved }: { d: D; places: Places; onSaved: () => void }) {
  const [kind, setKind] = useState<"farmer" | "group">("farmer");
  const [region, setRegion] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const v = Object.fromEntries([...new FormData(e.currentTarget)].map(([k, x]) => [k, String(x).trim()]));
    if (!v.name || v.name.length < 3 || !v.region_id || !v.district_id || (kind === "farmer" ? !v.gender : !v.contact_name || v.contact_name.length < 3)) return setError(d.required);
    const digits = (v.phone ?? "").replace(/[\s-]/g, "").replace(/^(\+255|0)/, "");
    if (!/^\d{9}$/.test(digits)) return setError(d.badPhone);
    setBusy(true);
    setError(null);
    const { error: failed } = await createClient().rpc("admin_add_farmer_record" as never, { p_kind: kind, p_data: { ...v, phone: `+255${digits}` } } as never);
    setBusy(false);
    if (failed) return setError(failed.code === "23505" ? d.duplicate : d.failed);
    onSaved();
  };

  return (
    <form className={styles.form} onSubmit={save} noValidate>
      <label>{d.kind}<select value={kind} onChange={(e) => setKind(e.target.value as "farmer" | "group")}><option value="farmer">{d.farmer}</option><option value="group">{d.group}</option></select></label>
      <label>{kind === "farmer" ? d.fullName : d.groupName}<input name="name" maxLength={200} /></label>
      {kind === "group" && <label>{d.contactName}<input name="contact_name" maxLength={200} /></label>}
      {kind === "farmer" && <label>{d.gender}<select name="gender" defaultValue=""><option value="">{d.choose}</option><option value="female">{d.female}</option><option value="male">{d.male}</option></select></label>}
      <label>{d.phone}<input name="phone" inputMode="tel" maxLength={13} /></label>
      <label>{d.region}<select name="region_id" value={region} onChange={(e) => setRegion(e.target.value)}><option value="">{d.choose}</option>{places.regions.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
      <label>{d.district}<select key={region} name="district_id" defaultValue=""><option value="">{d.choose}</option>{places.districts.filter((x) => String(x.regionId) === region).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
      {error && <p role="alert" className={styles.msg} data-tone="bad">{error}</p>}
      <button type="submit" className={`${styles.btn} ${styles.btnPrimary}`} disabled={busy}>{busy ? d.saving : d.save}</button>
    </form>
  );
}

export function AddFarmer({ d, places }: { d: D; places: Places }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  return (
    <>
      {saved && <p role="status" className={styles.msg} data-tone="ok">{d.saved}</p>}
      <div className={styles.toolbar}>
        <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => { setSaved(false); setOpen(true); }}><Plus size={18} aria-hidden="true" /> {d.button}</button>
      </div>
      <AdminModal open={open} title={d.button} closeLabel={d.close} onClose={() => setOpen(false)}>
        <Fields d={d} places={places} onSaved={() => { setOpen(false); setSaved(true); router.refresh(); }} />
      </AdminModal>
    </>
  );
}
