import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import styles from "./Dashboard.module.css";

type Props = {
  id: string;
  title: string;
  text: string;
  image: string;
  variant: "hero" | "promo";
  priority?: boolean;
  /** Optional call to action; omit it (or pass no href) and no button is shown. */
  action?: { label: string; href: string | null };
};

/** Deep-green banner with a yellow curved edge and a photo. Used for the welcome hero and the promotional banner. */
export function Banner({ id, title, text, image, variant, priority, action }: Props) {
  return (
    <section className={`${styles.banner} ${styles[variant]}`} aria-labelledby={id}>
      <div className={styles.bannerText}>
        <h2 id={id}>{title}</h2>
        <p>{text}</p>
        {action?.href && (
          <Link href={action.href} className={styles.promoButton}>
            {action.label} <ArrowRight size={18} aria-hidden="true" />
          </Link>
        )}
      </div>
      <Image src={image} alt="" fill priority={priority} sizes="(min-width: 900px) 60vw, 100vw" className={styles.bannerImg} />
    </section>
  );
}
