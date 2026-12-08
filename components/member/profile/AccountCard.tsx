import { CircleCheck, Hash, Layers, Mail, ShieldCheck, Sprout } from "lucide-react";
import pm from "../Profile.module.css";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";

type Props = { email: string | null; category: string | null; memberNumber: string; p: Dictionary["portal"]["profilePage"] };

/** Read-only account and membership details. Nothing here is editable and nothing is invented. */
export function AccountCard({ email, category, memberNumber, p }: Props) {
  const missing = <span className={pm.missing}>{p.notSet}</span>;
  return (
    <section className={pm.account} aria-labelledby="pf-account-title">
      <header className={pm.head}>
        <span className={pm.headIcon} aria-hidden="true"><ShieldCheck size={22} /></span>
        <div>
          <h2 id="pf-account-title">{p.accountInfoTitle}</h2>
          <p>{p.accountInfoSub}</p>
        </div>
      </header>
      <dl className={pm.rows}>
        <div><dt><Mail size={22} aria-hidden="true" />{p.emailLabel}</dt><dd>{email ?? missing}</dd></div>
        <div><dt><Layers size={22} aria-hidden="true" />{p.categoryLabel}</dt><dd>{category ? <span className={pm.pill}>{category}</span> : missing}</dd></div>
        <div><dt><Hash size={22} aria-hidden="true" />{p.numberLabel}</dt><dd>{memberNumber}</dd></div>
        <div><dt><CircleCheck size={22} aria-hidden="true" />{p.statusLabel}</dt><dd><span className={pm.pill}>{p.accountActive}</span></dd></div>
      </dl>
      <p className={pm.readOnly}>{p.accountInfoNote}</p>
      <div className={pm.hills} aria-hidden="true"><Sprout size={44} /></div>
    </section>
  );
}
