"use client";

import { useState } from "react";
import { CircleCheck, IdCard, Pencil, X } from "lucide-react";
import type { Profile } from "@/lib/data/profile";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { Avatar } from "../member/Avatar";
import { ProfileForm } from "./ProfileForm";
import styles from "./MemberArea.module.css";
import type { ReactNode } from "react";

type Props = {
  userId: string;
  profile: Profile;
  email: string | null;
  avatarUrl: string | null;
  items: { photo: boolean; idDoc: boolean };
  dict: { join: Dictionary["join"]; form: Dictionary["form"]; profile: Dictionary["accountPage"]["member"]["profile"]; saved: Dictionary["accountPage"]["member"]["saved"] };
  children?: ReactNode;
};

/**
 * What the person already gave at registration, shown as saved information with its status. Nothing here asks them to
 * enter it again; changing it is an intentional Edit.
 */
export function SavedDetails({ userId, profile, email, avatarUrl, items, dict, children }: Props) {
  const [editing, setEditing] = useState(false);
  const s = dict.saved;
  const f = dict.join;
  const place = [profile.village, profile.ward, profile.district, profile.region].filter(Boolean).join(", ");
  const rows: [string, string | null][] = [
    [f.review.name, profile.full_name],
    [f.review.email, email],
    [f.review.phone, profile.phone],
    [f.review.location, place || null],
    [f.review.occupation, profile.occupation],
  ];
  return (
    <section className={styles.card} aria-labelledby="mb-saved">
      <h2 id="mb-saved"><IdCard size={26} aria-hidden="true" />{s.title}</h2>
      <p>{s.intro}</p>
      <div className={styles.savedHead}>
        <Avatar name={profile.full_name} src={avatarUrl} className={styles.savedAvatar} />
        <ul className={styles.savedStatus}>
          <li><CircleCheck size={18} aria-hidden="true" />{items.photo ? s.photoSaved : s.photoMissing}</li>
          <li><CircleCheck size={18} aria-hidden="true" />{items.idDoc ? s.idSaved : s.idMissing}</li>
        </ul>
      </div>
      <dl className={styles.facts}>
        {rows.map(([k, v]) => v ? (<div key={k} className={styles.factRow}><dt>{k}</dt><dd>{v}</dd></div>) : null)}
      </dl>
      {children}
      {editing ? (
        <>
          <button type="button" className={styles.secondary} onClick={() => setEditing(false)}><X size={16} aria-hidden="true" /> {s.close}</button>
          <ProfileForm userId={userId} profile={profile} dict={{ join: dict.join, form: dict.form, profile: dict.profile }} />
        </>
      ) : (
        <button type="button" className={styles.secondary} onClick={() => setEditing(true)}><Pencil size={16} aria-hidden="true" /> {s.edit}</button>
      )}
    </section>
  );
}
