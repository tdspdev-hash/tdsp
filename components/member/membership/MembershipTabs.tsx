"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./Membership.module.css";

export type MembershipTab = { id: string; label: string };

/** In-page section links. The current section follows the click and the scroll position. */
export function MembershipTabs({ tabs, label }: { tabs: MembershipTab[]; label: string }) {
  const [current, setCurrent] = useState(tabs[0].id);
  // A click wins for a moment: side-by-side cards share a scroll position, so the observer must not flip the choice back.
  const clickedAt = useRef(0);

  useEffect(() => {
    const els = tabs.map((t) => document.getElementById(t.id)).filter((e): e is HTMLElement => !!e);
    const io = new IntersectionObserver(
      (entries) => {
        if (Date.now() - clickedAt.current < 1200) return;
        const hit = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (hit) setCurrent(hit.target.id);
      },
      { rootMargin: "-20% 0px -65% 0px" },
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [tabs]);

  return (
    <nav aria-label={label} className={styles.tabsWrap}>
      <ul className={styles.tabs}>
        {tabs.map((t) => (
          <li key={t.id}>
            <a href={`#${t.id}`} aria-current={current === t.id ? "true" : undefined} onClick={() => { clickedAt.current = Date.now(); setCurrent(t.id); }}>{t.label}</a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
