"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { ChevronDown } from "lucide-react";
import { SignOutButton } from "../account/SignOutButton";
import styles from "./Member.module.css";

type Props = { label: string; name: string; settingsHref: string; settingsLabel: string; websiteHref: string; websiteLabel: string; signOutLabel: string };

/** Name, settings, back to the public website and sign-out. Closes on navigation, Escape and a click elsewhere. */
export function AccountMenu({ label, name, settingsHref, settingsLabel, websiteHref, websiteLabel, signOutLabel }: Props) {
  const ref = useRef<HTMLDetailsElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    if (ref.current) ref.current.open = false;
  }, [pathname]);

  useEffect(() => {
    const close = (e: Event) => {
      const menu = ref.current;
      if (!menu?.open) return;
      if (e instanceof KeyboardEvent) {
        if (e.key !== "Escape") return;
        menu.querySelector("summary")?.focus();
      } else if (menu.contains(e.target as Node)) return;
      menu.open = false;
    };
    document.addEventListener("keydown", close);
    document.addEventListener("pointerdown", close);
    return () => {
      document.removeEventListener("keydown", close);
      document.removeEventListener("pointerdown", close);
    };
  }, []);

  return (
    <details ref={ref} className={styles.menu}>
      <summary className={styles.iconButton} aria-label={label}>
        <ChevronDown size={20} aria-hidden="true" />
      </summary>
      <div className={styles.menuPanel}>
        <p className={styles.menuName}>{name}</p>
        <Link href={settingsHref}>{settingsLabel}</Link>
        <Link href={websiteHref}>{websiteLabel}</Link>
        <SignOutButton label={signOutLabel} />
      </div>
    </details>
  );
}
