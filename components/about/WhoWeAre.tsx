import Image from "next/image";
import { GraduationCap, Handshake, Layers, Leaf, type LucideIcon } from "lucide-react";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import styles from "./WhoWeAre.module.css";

const PILLARS: { key: keyof Dictionary["about"]["who"]["pillars"]; Icon: LucideIcon; accent?: boolean }[] = [
  { key: "farming", Icon: Leaf },
  { key: "youth", Icon: GraduationCap },
  { key: "value", Icon: Layers },
  { key: "partners", Icon: Handshake, accent: true },
];

/**
 * "TDSP ni Nani?": the white card that overlaps the hero. Photo and text (two columns on desktop), then the four
 * pillars across the full width: one per row on phones, two on tablets, four on desktop.
 * The photo is an interim placeholder from the design mockup (AI-generated,
 * not a real TDSP beneficiary) and must be replaced with approved photography.
 */
export function WhoWeAre({ dict }: { dict: Dictionary["about"]["who"] }) {
  return (
    <section className={`containerWide ${styles.wrap}`} aria-labelledby="who-title">
      <div className={styles.card}>
        <div className={styles.photo}>
          <Image
            src="/hero-farmer.jpg"
            alt={dict.photoAlt}
            fill
            sizes="(min-width: 900px) 40vw, 100vw"
            className={styles.img}
          />
          <span className={styles.photoAccent} aria-hidden="true" />
        </div>

        <div className={styles.body}>
          <p className={styles.eyebrow}>
            <span className={styles.line} aria-hidden="true" />
            {dict.eyebrow}
          </p>
          <h2 id="who-title" className={styles.title}>
            {dict.title}
          </h2>
          <p className={styles.slogan}>{dict.slogan}</p>
          <p className={styles.text}>{dict.text}</p>
          <p className={styles.text}>{dict.text2}</p>
          <p className={styles.text}>{dict.text3}</p>
          <p className={styles.belief}>{dict.belief}</p>
          <p className={styles.registration}>{dict.registration}</p>
        </div>

        <div className={styles.pillars}>
          <h3 id="pillars-title" className={styles.pillarsTitle}>{dict.pillarsTitle}</h3>
          <ul className={styles.focus} aria-labelledby="pillars-title">
            {PILLARS.map(({ key, Icon, accent }) => (
              <li key={key} className={styles.focusItem}>
                <Icon size={36} strokeWidth={1.75} aria-hidden="true" className={accent ? styles.iconGold : styles.icon} />
                <h4 className={styles.focusLabel}>{dict.pillars[key].title}</h4>
                <p>{dict.pillars[key].text}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
