import Image from "next/image";
import { ArrowRight } from "lucide-react";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import styles from "./Training.module.css";

/** Featured banner from the approved mockup. Static: the mockup's carousel arrows and dots are not built (one message, nothing to rotate). */
export function TrainingHero({ dict, listId }: { dict: Dictionary["portal"]["trainingPage"]; listId: string }) {
  const h = dict.hero;
  return (
    <section className={styles.hero} aria-labelledby="tr-hero-title">
      <div className={styles.heroText}>
        <span className={styles.pill}>{h.pill}</span>
        <h2 id="tr-hero-title">{h.a} <span className={styles.hl1}>{h.b}</span> {h.c} <span className={styles.hl2}>{h.d}</span></h2>
        <p className={styles.heroLong}>{h.text}</p>
        <p className={styles.heroShort}>{h.textShort}</p>
        <a href={`#${listId}`} className={styles.heroCta}>{h.cta}<ArrowRight size={18} aria-hidden="true" /></a>
      </div>
      <div className={styles.heroPhoto} aria-hidden="true">
        <Image src="/demo/training/hero-desktop.jpg" alt="" fill sizes="(max-width: 899px) 0px, 520px" className={styles.heroImgDesktop} priority />
        <Image src="/demo/training/hero-mobile.jpg" alt="" fill sizes="(max-width: 899px) 300px, 0px" className={styles.heroImgMobile} priority />
      </div>
    </section>
  );
}
