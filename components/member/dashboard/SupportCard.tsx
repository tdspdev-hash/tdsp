import { Headset } from "lucide-react";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { siteConfig } from "@/lib/site-config";
import styles from "./Dashboard.module.css";

/** "sidebar": desktop sidebar, every member page. "page": phone and tablet, dashboard only. Contact details come from siteConfig only (TDSP's own documents), never from a mockup. */
export function SupportCard({ dict, placement }: { dict: Dictionary["portal"]["dash"]; placement: "sidebar" | "page" }) {
  const phone = siteConfig.phones[0];
  return (
    <aside className={`${styles.support} ${placement === "sidebar" ? styles.supportSide : styles.supportPage}`} aria-label={dict.support.title}>
      <Headset size={28} aria-hidden="true" />
      <div>
        <strong>{dict.support.title}</strong>
        <a href={`tel:${phone.tel}`}>{phone.display}</a>
        <a href={`mailto:${siteConfig.email}`}>{siteConfig.email}</a>
      </div>
    </aside>
  );
}
