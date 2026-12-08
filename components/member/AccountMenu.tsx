"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, CircleCheck, ExternalLink, Settings, UserRound } from "lucide-react";
import { SignOutButton } from "../account/SignOutButton";
import { Avatar } from "./Avatar";
import styles from "./Member.module.css";

type Props = {
  label: string;
  name: string;
  /** "Member · Kawaida" (category omitted when unknown). */
  role: string;
  activeLabel: string;
  profileHref: string;
  profileLabel: string;
  settingsHref: string;
  settingsLabel: string;
  websiteHref: string;
  websiteLabel: string;
  signOutLabel: string;
  /** Signed URL of the member's profile photo; initials when absent. */
  avatarUrl?: string | null;
};

/**
 * Header account menu: identity, My Profile, Settings, Back to website, then Sign out.
 * Closes on navigation, Escape (focus returns to the button) and a click elsewhere. Built on <details>, so the
 * button is keyboard-operable and exposes its expanded state; links and Sign out are ordinary Tab stops.
 */
export function AccountMenu({ label, name, role, activeLabel, profileHref, profileLabel, settingsHref, settingsLabel, websiteHref, websiteLabel, signOutLabel, avatarUrl }: Props) {
  const ref = useRef<HTMLDetailsElement>(null);
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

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
    <details ref={ref} className={styles.menu} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary role="button" className={styles.menuTrigger} aria-label={label} aria-haspopup="true" aria-expanded={open}>
        <Avatar name={name} src={avatarUrl} className={styles.menuTriggerAvatar} />
        <ChevronDown size={18} aria-hidden="true" className={open ? styles.menuFlip : undefined} />
      </summary>
      <div className={styles.menuPanel} role="group" aria-label={label}>
        <div className={styles.menuIdentity}>
          <Avatar name={name} src={avatarUrl} className={styles.menuAvatar} />
          <div>
            <p className={styles.menuName}>{name}</p>
            <p className={styles.menuRole}>{role}</p>
            <p className={styles.menuStatus}><CircleCheck size={14} aria-hidden="true" />{activeLabel}</p>
          </div>
        </div>
        <nav className={styles.menuLinks} aria-label={label}>
          <Link href={profileHref} aria-current={pathname === profileHref ? "page" : undefined}><UserRound size={20} aria-hidden="true" />{profileLabel}</Link>
          <Link href={settingsHref} aria-current={pathname === settingsHref ? "page" : undefined}><Settings size={20} aria-hidden="true" />{settingsLabel}</Link>
          <Link href={websiteHref}><ExternalLink size={20} aria-hidden="true" />{websiteLabel}</Link>
        </nav>
        <div className={styles.menuSignOut}><SignOutButton label={signOutLabel} /></div>
      </div>
    </details>
  );
}
