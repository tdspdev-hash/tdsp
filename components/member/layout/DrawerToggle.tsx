"use client";

import { Menu } from "lucide-react";
import { DRAWER_EVENT } from "./MemberSidebar";
import styles from "./MemberSidebar.module.css";

/** Hamburger in the member header (below 900px). Opens the shared sidebar as a drawer. */
export function DrawerToggle({ label }: { label: string }) {
  return (
    <button type="button" className={styles.burger} aria-label={label} aria-controls="member-sidebar" onClick={() => window.dispatchEvent(new Event(DRAWER_EVENT))}>
      <Menu size={24} aria-hidden="true" />
    </button>
  );
}
