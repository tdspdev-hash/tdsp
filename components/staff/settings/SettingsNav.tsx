"use client";

import { useEffect, useState } from "react";
import { Building2, ChevronRight, Globe, LayoutGrid, Mail, Phone, ShieldCheck, SlidersHorizontal } from "lucide-react";
import px from "./Settings.module.css";

export type SettingsLabels = { navLabel: string; items: { id: string; nav: string; title: string; text: string }[]; overview: string };
const ICONS: Record<string, React.ComponentType<{ size?: number; "aria-hidden"?: boolean | "true" }>> = { organisation: Building2, contact: Phone, email: Mail, account: ShieldCheck, language: Globe, system: SlidersHorizontal };

/** Section shortcuts: a horizontal bar and six cards on desktop, a stacked list on phones. They only scroll to sections of this page; the bar highlights the section in view. */
export function SettingsNav({ labels }: { labels: SettingsLabels }) {
  const [active, setActive] = useState("overview");
  useEffect(() => {
    const ids = labels.items.map((i) => i.id);
    const obs = new IntersectionObserver((entries) => {
      const seen = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (seen) setActive(seen.target.id);
    }, { rootMargin: "-20% 0px -65% 0px" });
    ids.forEach((id) => { const el = document.getElementById(id); if (el) obs.observe(el); });
    const top = () => { if (window.scrollY < 200) setActive("overview"); };
    window.addEventListener("scroll", top, { passive: true });
    return () => { obs.disconnect(); window.removeEventListener("scroll", top); };
  }, [labels.items]);
  const go = (id: string) => (e: React.MouseEvent) => { e.preventDefault(); setActive(id); document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }); };
  return (
    <>
      <nav className={px.bar} aria-label={labels.navLabel}>
        <a href="#top" className={px.barItem} aria-current={active === "overview" ? "true" : undefined} onClick={(e) => { e.preventDefault(); setActive("overview"); window.scrollTo({ top: 0, behavior: "smooth" }); }}><LayoutGrid size={18} aria-hidden="true" />{labels.overview}</a>
        {labels.items.map((i) => { const I = ICONS[i.id]; return <a key={i.id} href={`#${i.id}`} className={px.barItem} aria-current={active === i.id ? "true" : undefined} onClick={go(i.id)}><I size={18} aria-hidden="true" />{i.nav}</a>; })}
      </nav>
      <ul className={px.cards}>
        {labels.items.map((i) => { const I = ICONS[i.id]; return (
          <li key={i.id}><a href={`#${i.id}`} onClick={go(i.id)}><span className={px.cIcon} aria-hidden="true"><I size={24} /></span><span className={px.cText}><strong>{i.title}</strong><small>{i.text}</small></span><ChevronRight className={px.cChev} size={20} aria-hidden="true" /></a></li>
        ); })}
      </ul>
    </>
  );
}
