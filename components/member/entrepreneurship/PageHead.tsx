import styles from "./Entrepreneurship.module.css";

/** Title and one-line description of an Ujasiriamali page (each page owns its single h1). */
export function PageHead({ title, text }: { title: string; text?: string }) {
  return <div className={styles.titleBlock}><h1>{title}</h1>{text && <p>{text}</p>}</div>;
}
