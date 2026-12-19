import Link from "next/link";
import { ArrowRight, Banknote, CircleDollarSign, ClipboardCheck, Info, Landmark, Send, ShieldCheck, Smartphone, HeartHandshake } from "lucide-react";
import type { PaymentMethod } from "@/lib/membership/payment-details";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import px from "./Payments.module.css";

type P = Dictionary["staff"]["panel"]["payments"];
type Labels = Dictionary["accountPage"]["member"]["payment"]["payTo"];

/** Where members pay (read from the site settings, never typed here), the Funding shortcut, the manual-check notice and the four-step flow. Read-only. */
export function PaymentsInfo({ methods, labels, p, fundingHref }: { methods: PaymentMethod[]; labels: Labels; p: P; fundingHref: string }) {
  const u = p.ui;
  const steps = [u.flowSteps.s1, u.flowSteps.s2, u.flowSteps.s3, u.flowSteps.s4];
  const icons = [Banknote, Send, ClipboardCheck, ShieldCheck];
  return (
    <>
      <div className={px.mid}>
        <section className={px.panel} style={{ margin: 0 }} aria-label={p.methodsTitle} data-testid="staff-payment-methods">
          <div className={px.panelHead}>
            <span className={px.panelIcon} aria-hidden="true"><CircleDollarSign size={24} /></span>
            <div><h2>{p.methodsTitle}</h2><p>{p.methodsNote}</p></div>
          </div>
          {methods.length === 0 ? <p role="status">{p.notConfigured}</p> : (
            <div className={px.methods}>
              {methods.map((m) => (
                <article key={m.kind} className={px.method}>
                  <h3>{m.kind === "bank" ? <Landmark size={20} aria-hidden="true" /> : <Smartphone size={20} aria-hidden="true" />}{m.kind === "bank" ? u.bankTitle : u.mobileTitle}</h3>
                  <dl>{m.rows.map((r) => <div key={r.key}><dt>{labels[r.key]}</dt><dd>{r.value}</dd></div>)}</dl>
                </article>
              ))}
            </div>
          )}
          <p className={px.notice}><Info size={18} aria-hidden="true" /><span>{p.outsideNote}</span></p>
        </section>
        <section className={`${px.panel} ${px.fund}`} style={{ margin: 0 }} aria-label={u.fundingTitle}>
          <div className={px.panelHead} style={{ margin: 0 }}>
            <span className={px.panelIcon} aria-hidden="true"><HeartHandshake size={24} /></span>
            <h2>{u.fundingTitle}</h2>
          </div>
          <p>{p.projectNote}</p>
          <Link href={fundingHref} className={px.fundBtn}>{p.fundingLink} <ArrowRight size={16} aria-hidden="true" /></Link>
        </section>
      </div>
      <section className={px.panel} aria-label={p.flowTitle}>
        <div className={px.panelHead}><span className={px.panelIcon} aria-hidden="true"><ClipboardCheck size={24} /></span><h2>{p.flowTitle}</h2></div>
        <ol className={px.flow}>
          {steps.map((s, i) => { const I = icons[i]; return (
            <li key={s.t}>
              <div className={px.stepTop}><span className={px.stepNo} aria-hidden="true">{i + 1}</span><I className={px.stepIcon} size={24} aria-hidden="true" /></div>
              <strong>{s.t}</strong><p>{s.x}</p>
            </li>
          ); })}
        </ol>
      </section>
    </>
  );
}
