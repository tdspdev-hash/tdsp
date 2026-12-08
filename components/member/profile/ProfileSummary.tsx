import Link from "next/link";
import { CircleCheck, Hash, IdCard, Pencil } from "lucide-react";
import pm from "../Profile.module.css";
import { ProfilePhoto } from "./ProfilePhoto";
import type { OwnAvatar } from "@/lib/data/avatar";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";

type Props = { userId: string; avatar: OwnAvatar; name: string; email: string | null; category: string | null; memberNumber: string; p: Dictionary["portal"]["profilePage"] };

/** Identity card: avatar, name, status, email and the read-only membership category and number. Real values only. */
export function ProfileSummary({ userId, avatar, name, email, category, memberNumber, p }: Props) {
  return (
    <section className={pm.summary} aria-label={p.summaryLabel}>
      <ProfilePhoto userId={userId} name={name} url={avatar?.url ?? null} path={avatar?.path ?? null} p={p} />
      <div className={pm.who}>
        <div className={pm.nameLine}>
          <strong>{name}</strong>
          <span className={pm.status}><CircleCheck size={16} aria-hidden="true" />{p.accountActive}</span>
        </div>
        {email && <span className={pm.email}>{email}</span>}
      </div>
      <dl className={pm.meta}>
        <div><IdCard size={30} aria-hidden="true" /><dt>{p.categoryLabel}</dt><dd>{category ?? <span className={pm.missing}>{p.notSet}</span>}</dd></div>
        <div><Hash size={30} aria-hidden="true" /><dt>{p.numberLabel}</dt><dd>{memberNumber}</dd></div>
      </dl>
      <Link href="#pf-fullName" className={pm.edit}><Pencil size={18} aria-hidden="true" />{p.editProfile}</Link>
    </section>
  );
}
